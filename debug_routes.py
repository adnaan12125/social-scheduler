"""Direct test to get the real 500 error traceback."""
import traceback
from fastapi.testclient import TestClient

try:
    from main import app
    client = TestClient(app, raise_server_exceptions=True)

    print("--- GET /api/posts ---")
    try:
        r = client.get("/api/posts")
        print("Status:", r.status_code)
        print("Body:", r.text[:500])
    except Exception:
        traceback.print_exc()

    print()
    print("--- GET /api/posts/analytics ---")
    try:
        r = client.get("/api/posts/analytics")
        print("Status:", r.status_code)
        print("Body:", r.text[:500])
    except Exception:
        traceback.print_exc()

    print()
    print("--- GET /api/posts/upcoming ---")
    try:
        r = client.get("/api/posts/upcoming")
        print("Status:", r.status_code)
        print("Body:", r.text[:500])
    except Exception:
        traceback.print_exc()

except Exception:
    traceback.print_exc()
