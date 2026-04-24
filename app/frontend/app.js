/* ════════════════════════════════════════════════════════════════════
   PostMind — Frontend Application Logic
   ════════════════════════════════════════════════════════════════════ */

const API = '/api';

/* ── Utility helpers ─────────────────────────────────────────────── */
const $  = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function showToast(msg, type = 'info', duration = 3500) {
  const t = $('#global-toast');
  t.textContent = msg;
  t.className = `global-toast ${type}`;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), duration);
}

async function apiFetch(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/* ── Nav / section switching ─────────────────────────────────────── */
let currentSection = 'generator';

function switchSection(name) {
  $$('.nav-tab').forEach(t => {
    const active = t.dataset.section === name;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active);
  });
  $$('.section').forEach(s => s.classList.toggle('active', s.id === `section-${name}`));
  currentSection = name;

  // Lazy-load data when switching tabs
  if (name === 'upcoming')  loadUpcoming();
  if (name === 'analytics') loadAnalytics();
}

$$('.nav-tab').forEach(tab => {
  tab.addEventListener('click', () => switchSection(tab.dataset.section));
});

/* ── API health check ────────────────────────────────────────────── */
async function checkHealth() {
  const dot  = $('#status-dot');
  const text = $('#status-text');
  try {
    await fetch(`${API}/posts?limit=1`);
    dot.classList.add('online');
    dot.classList.remove('offline');
    text.textContent = 'API connected';
  } catch {
    dot.classList.add('offline');
    text.textContent = 'API offline';
  }
}
checkHealth();

/* ══════════════════════════════════════════════════════════════════
   SECTION 1 — SMART GENERATOR
   ══════════════════════════════════════════════════════════════════ */

/* Character counter */
const draftTA = $('#draft-content');
draftTA.addEventListener('input', () => {
  $('#char-count').textContent = draftTA.value.length;
});

/* Platform selector */
let selectedPlatform = 'LinkedIn';
$$('.platform-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.platform-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-checked', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-checked', 'true');
    selectedPlatform = btn.dataset.platform;
  });
});

/* ── Generate Smart Post ─────────────────────────────────────────── */
$('#btn-generate').addEventListener('click', async () => {
  const content = draftTA.value.trim();
  if (!content) { showToast('Please enter your post content first.', 'error'); return; }

  const btn = $('#btn-generate');
  btn.classList.add('loading');
  btn.disabled = true;
  showResultLoading();

  try {
    const data = await apiFetch('/posts/smart', {
      method: 'POST',
      body: JSON.stringify({ content, platform: selectedPlatform }),
    });
    renderSmartResult(data, content);
    // Pre-fill scheduler
    prefillScheduler(data.improved_content, selectedPlatform, data.engagement_score, data.score_reason);
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error', 5000);
    resetResultCard();
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
});

function showResultLoading() {
  $('#result-placeholder').classList.add('hidden');
  const rc = $('#result-content');
  rc.classList.remove('hidden');
  rc.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1rem;padding:0.5rem">
      <div class="skeleton" style="height:90px;border-radius:14px"></div>
      <div class="skeleton" style="height:110px;border-radius:14px"></div>
      <div class="skeleton" style="height:40px;border-radius:8px;width:60%"></div>
      <div class="skeleton" style="height:48px;border-radius:8px"></div>
    </div>`;
}

function resetResultCard() {
  $('#result-placeholder').classList.remove('hidden');
  $('#result-content').classList.add('hidden');
  $('#result-content').innerHTML = buildResultHTML();
  bindResultActions();
}

function buildResultHTML() {
  return `
    <!-- Score Banner -->
    <div class="score-banner" id="score-banner">
      <div class="score-circle" id="score-circle">
        <span class="score-value" id="score-value">—</span>
        <span class="score-label">/ 10</span>
      </div>
      <div class="score-info">
        <p class="score-reason" id="score-reason">—</p>
        <p class="best-time-badge" id="best-time">Best time: –</p>
      </div>
    </div>
    <!-- Before / After -->
    <div class="compare-grid">
      <div class="compare-panel before-panel">
        <span class="compare-tag before-tag">BEFORE</span>
        <p class="compare-text" id="original-text"></p>
      </div>
      <div class="compare-panel after-panel">
        <span class="compare-tag after-tag">AFTER</span>
        <p class="compare-text" id="improved-text"></p>
        <button class="copy-btn" id="copy-improved" aria-label="Copy improved content">Copy</button>
      </div>
    </div>
    <!-- Hashtags -->
    <div class="hashtag-section">
      <h3 class="hashtag-title">Suggested Hashtags</h3>
      <div class="hashtag-cloud" id="hashtag-cloud"></div>
    </div>
    <!-- Schedule CTA -->
    <button class="btn btn-primary schedule-cta" id="btn-quick-schedule" aria-label="Schedule this post">
      Schedule This Post
    </button>`;
}

function renderSmartResult(data, originalContent) {
  const rc = $('#result-content');
  rc.innerHTML = buildResultHTML();
  rc.classList.remove('hidden');
  $('#result-placeholder').classList.add('hidden');

  // Score
  const score = data.engagement_score;
  $('#score-value').textContent = score;
  // Colour the score circle based on value
  const circle = $('#score-circle');
  if (score >= 8)      circle.style.background = 'linear-gradient(135deg,#059669,#10b981)';
  else if (score >= 5) circle.style.background = 'linear-gradient(135deg,#d97706,#f59e0b)';
  else                 circle.style.background = 'linear-gradient(135deg,#b91c1c,#ef4444)';

  $('#score-reason').textContent = data.score_reason;
  $('#best-time').textContent = `Best time: ${data.best_time}`;

  // Before / after
  $('#original-text').textContent = originalContent;
  $('#improved-text').textContent = data.improved_content;

  // Hashtags
  const cloud = $('#hashtag-cloud');
  cloud.innerHTML = '';
  (data.hashtags || []).forEach(tag => {
    const chip = document.createElement('span');
    chip.className = 'hashtag-chip';
    chip.textContent = tag;
    chip.title = 'Click to copy';
    chip.addEventListener('click', () => { copyText(tag); showToast(`Copied ${tag}`, 'success', 1800); });
    cloud.appendChild(chip);
  });

  bindResultActions();
}

function bindResultActions() {
  const copyBtn = $('#copy-improved');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const text = $('#improved-text')?.textContent;
      if (text) { copyText(text); showToast('Copied to clipboard!', 'success', 2000); }
    });
  }
  const quickSched = $('#btn-quick-schedule');
  if (quickSched) {
    quickSched.addEventListener('click', () => switchSection('schedule'));
  }
}

function copyText(str) {
  navigator.clipboard?.writeText(str).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = str; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  });
}

/* ── Multi-platform conversion ────────────────────────────────────── */
$('#btn-convert').addEventListener('click', async () => {
  const content = draftTA.value.trim();
  if (!content) { showToast('Enter content first.', 'error'); return; }

  const btn = $('#btn-convert');
  btn.classList.add('loading'); btn.disabled = true;

  try {
    const data = await apiFetch('/posts/convert', {
      method: 'POST',
      body: JSON.stringify({ content, platform: selectedPlatform }),
    });
    renderConvertResult(data);
    $('#convert-card').classList.remove('hidden');
    $('#convert-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error', 5000);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
});

const PLAT_ICONS = { LinkedIn: 'in', Twitter: 'tw', Instagram: 'ig' };

function renderConvertResult(data) {
  const container = $('#platform-versions');
  container.innerHTML = '';
  Object.entries(data).forEach(([plat, text]) => {
    const div = document.createElement('div');
    div.className = 'pv-panel';
    div.innerHTML = `
      <div class="pv-title">${PLAT_ICONS[plat] || ''} ${plat}</div>
      <p class="pv-text">${escHtml(text)}</p>
      <button class="copy-btn" style="margin-top:0.5rem">Copy</button>`;
    div.querySelector('.copy-btn').addEventListener('click', () => {
      copyText(text); showToast(`Copied ${plat} version!`, 'success', 1800);
    });
    container.appendChild(div);
  });
}

/* ══════════════════════════════════════════════════════════════════
   SECTION 2 — SCHEDULER
   ══════════════════════════════════════════════════════════════════ */

// Set min datetime to now
function setMinDate() {
  const dtInput = $('#sch-datetime');
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  dtInput.min = now.toISOString().slice(0, 16);
}
setMinDate();

function prefillScheduler(content, platform, score, reason) {
  $('#sch-content').value = content || '';
  const sel = $('#sch-platform');
  if (platform) sel.value = platform;
  if (score)  $('#sch-score').value = score;
  if (reason) $('#sch-reason').value = reason;
}

/* ── Media Upload ────────────────────────────────────────────────── */
let uploadedMediaUrl = null;

const mediaInput = $('#sch-media');
const fileUploadBtn = $('label[for="sch-media"]');
const mediaPreview = $('#media-preview');

async function uploadMedia(file) {
  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await fetch(`${API}/posts/upload-media`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `Upload failed (HTTP ${res.status})`);
    }
    return res.json();
  } catch (err) {
    throw new Error(err.message);
  }
}

mediaInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const btn = $('#btn-schedule');
  btn.disabled = true;
  btn.textContent = 'Uploading media...';

  try {
    const { media_url } = await uploadMedia(file);
    uploadedMediaUrl = media_url;

    // Show preview
    mediaPreview.innerHTML = '';
    const mediaItem = document.createElement('div');
    mediaItem.className = 'media-item';

    if (file.type.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = media_url;
      mediaItem.appendChild(img);
    } else if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.src = media_url;
      video.controls = false;
      mediaItem.appendChild(video);
    }

    const removeBtn = document.createElement('button');
    removeBtn.className = 'media-item-remove';
    removeBtn.textContent = 'x';
    removeBtn.onclick = () => {
      uploadedMediaUrl = null;
      mediaInput.value = '';
      mediaPreview.innerHTML = '';
    };
    mediaItem.appendChild(removeBtn);

    const infoDiv = document.createElement('div');
    infoDiv.className = 'media-info';
    infoDiv.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB`;
    mediaItem.appendChild(infoDiv);

    mediaPreview.appendChild(mediaItem);
    showToast('Media uploaded successfully!', 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error', 5000);
    mediaInput.value = '';
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Schedule Post';
  }
});

// Drag & drop
fileUploadBtn.addEventListener('dragover', (e) => {
  e.preventDefault();
  fileUploadBtn.classList.add('dragover');
});
fileUploadBtn.addEventListener('dragleave', () => {
  fileUploadBtn.classList.remove('dragover');
});
fileUploadBtn.addEventListener('drop', (e) => {
  e.preventDefault();
  fileUploadBtn.classList.remove('dragover');
  const file = e.dataTransfer.files?.[0];
  if (file) {
    mediaInput.files = e.dataTransfer.files;
    mediaInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
});

$('#btn-schedule').addEventListener('click', async () => {
  const content     = $('#sch-content').value.trim();
  const platform    = $('#sch-platform').value;
  const scheduledAt = $('#sch-datetime').value;
  const score       = parseInt($('#sch-score').value) || null;
  const reason      = $('#sch-reason').value.trim() || null;

  if (!content)     { showToast('Post content is required.', 'error'); return; }
  if (!scheduledAt) { showToast('Please choose a date & time.', 'error'); return; }

  const btn = $('#btn-schedule');
  btn.classList.add('loading'); btn.disabled = true;

  try {
    await apiFetch('/posts', {
      method: 'POST',
      body: JSON.stringify({
        content, platform,
        scheduled_at: new Date(scheduledAt).toISOString(),
        engagement_score: score,
        score_reason: reason,
        media_url: uploadedMediaUrl,
      }),
    });
    // Show success, reset form
    const toast = $('#schedule-success');
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 4000);
    $('#sch-content').value = '';
    $('#sch-datetime').value = '';
    $('#sch-score').value = '';
    $('#sch-reason').value = '';
    mediaInput.value = '';
    mediaPreview.innerHTML = '';
    uploadedMediaUrl = null;
    showToast('Post scheduled!', 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error', 5000);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
});

/* ══════════════════════════════════════════════════════════════════
   SECTION 3 — UPCOMING POSTS
   ══════════════════════════════════════════════════════════════════ */

$('#btn-refresh-upcoming').addEventListener('click', loadUpcoming);

async function loadUpcoming() {
  const list = $('#upcoming-list');
  list.innerHTML = '<div class="skeleton" style="height:120px;border-radius:14px;grid-column:1/-1"></div>';
  try {
    const posts = await apiFetch('/posts/upcoming');
    renderPostGrid(list, posts, true);
  } catch (err) {
    list.innerHTML = `<p class="empty-state">Error: ${escHtml(err.message)}</p>`;
  }
}

/* ══════════════════════════════════════════════════════════════════
   SECTION 4 — ANALYTICS
   ══════════════════════════════════════════════════════════════════ */

async function loadAnalytics() {
  const grid = $('#analytics-grid');
  const allList = $('#all-posts-list');
  grid.innerHTML = '<div class="skeleton" style="height:120px;border-radius:14px"></div>'.repeat(3);
  allList.innerHTML = '<div class="skeleton" style="height:120px;border-radius:14px;grid-column:1/-1"></div>';

  try {
    const [analytics, posts] = await Promise.all([
      apiFetch('/posts/analytics'),
      apiFetch('/posts'),
    ]);
    renderAnalytics(grid, analytics);
    renderPostGrid(allList, posts, false);
  } catch (err) {
    grid.innerHTML = `<p style="color:var(--danger)">${escHtml(err.message)}</p>`;
  }
}

function renderAnalytics(container, data) {
  // Summary stats
  let html = `
    <div class="stat-card">
      <div class="stat-icon">Posts</div>
      <div class="stat-value">${data.total_posts}</div>
      <div class="stat-label">Total Posts</div>
    </div>
    <div class="stat-card">
      <div class="stat-icon">Score</div>
      <div class="stat-value">${data.average_engagement_score ?? '—'}</div>
      <div class="stat-label">Avg Engagement</div>
    </div>`;

  // Platform breakdown card
  let platRows = '';
  (data.posts_by_platform || []).forEach(p => {
    platRows += `
      <div class="platform-stat-row">
        <span>${PLAT_ICONS[p.platform] || ''} ${escHtml(p.platform)}</span>
        <span style="display:flex;gap:1.5rem;color:var(--text-secondary)">
          <span>${p.count} posts</span>
          <span style="color:#a78bfa">${p.avg_score ?? '—'} avg</span>
        </span>
      </div>`;
  });

  html += `
    <div class="stat-card" style="text-align:left;grid-column:span 1">
      <div class="card-header" style="margin-bottom:0.75rem">
        <span class="card-icon">Stats</span>
        <span class="card-title">By Platform</span>
      </div>
      ${platRows || '<p style="color:var(--text-muted);font-size:0.875rem">No data yet</p>'}
    </div>`;

  container.innerHTML = html;
}

/* ── Post Card Renderer ───────────────────────────────────────────── */
function renderPostGrid(container, posts, showStatusActions) {
  if (!posts || posts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">--</div>
        <p>No posts here yet</p>
      </div>`;
    return;
  }

  container.innerHTML = '';
  posts.forEach(p => {
    const card = document.createElement('div');
    card.className = 'post-card';
    card.dataset.id = p.id;

    const statusActions = showStatusActions ? `
      <div class="post-actions">
        <button class="status-btn" data-id="${p.id}" data-status="posted">Mark Posted</button>
        <button class="status-btn" data-id="${p.id}" data-status="failed">Mark Failed</button>
      </div>` : '';

    const mediaHtml = p.media_url ? `
      <div style="margin: 0.75rem 0; border-radius: var(--radius-sm); overflow: hidden; border: 1px solid var(--border);">
        ${p.media_url.match(/\.(mp4|webm|mov)$/i) 
          ? `<video src="${escHtml(p.media_url)}" style="width: 100%; height: 160px; object-fit: cover;" controls></video>`
          : `<img src="${escHtml(p.media_url)}" alt="Post media" style="width: 100%; height: 160px; object-fit: cover;" />`}
      </div>` : '';

    card.innerHTML = `
      <div class="post-card-header">
        <span class="post-platform ${escHtml(p.platform)}">${PLAT_ICONS[p.platform] || ''} ${escHtml(p.platform)}</span>
        <span class="post-status ${escHtml(p.status)}">${escHtml(p.status)}</span>
      </div>
      <p class="post-content">${escHtml(p.content)}</p>
      ${mediaHtml}
      <div class="post-meta">
        <span>Scheduled: ${fmtDate(p.scheduled_at)}</span>
        ${p.engagement_score ? `<span class="post-score">Score: ${p.engagement_score}/10</span>` : ''}
      </div>
      ${p.score_reason ? `<p style="font-size:0.78rem;color:var(--text-muted);margin-top:0.4rem;font-style:italic">${escHtml(p.score_reason)}</p>` : ''}
      ${statusActions}`;

    // Status action buttons
    card.querySelectorAll('.status-btn').forEach(btn => {
      btn.addEventListener('click', () => updateStatus(btn.dataset.id, btn.dataset.status, card));
    });

    container.appendChild(card);
  });
}

async function updateStatus(id, status, cardEl) {
  try {
    const updated = await apiFetch(`/posts/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    // Update badge in-place
    const badge = cardEl.querySelector('.post-status');
    badge.textContent = updated.status;
    badge.className = `post-status ${updated.status}`;
    // Hide actions
    const actions = cardEl.querySelector('.post-actions');
    if (actions) actions.remove();
    showToast(`Status updated to "${status}"`, 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

/* ── HTML escape ──────────────────────────────────────────────────── */
function escHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
