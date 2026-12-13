import sys
import os
import shutil

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.abspath(os.path.join(current_dir, ".."))
backend_dir = os.path.join(root_dir, "backend")

if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Find seeded radar.db
db_candidates = [
    os.path.join(backend_dir, "radar.db"),
    os.path.join(root_dir, "radar.db"),
    os.path.abspath("backend/radar.db"),
    os.path.abspath("radar.db"),
]

source_db = None
for candidate in db_candidates:
    if os.path.exists(candidate):
        source_db = candidate
        break

if not source_db:
    source_db = os.path.join(backend_dir, "radar.db")

# In Vercel serverless environments, the source tree is read-only.
# Copy database to /tmp so write operations (sessions, orders, updates) succeed.
is_serverless = os.environ.get("VERCEL") == "1" or not os.access(os.path.dirname(source_db), os.W_OK)
if is_serverless:
    writable_db = "/tmp/radar.db"
    if os.path.exists(source_db):
        try:
            if not os.path.exists(writable_db) or os.path.getsize(writable_db) == 0:
                shutil.copy2(source_db, writable_db)
            db_path = writable_db
        except Exception:
            db_path = source_db
    else:
        db_path = writable_db
else:
    db_path = source_db

os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
os.environ.setdefault("JWT_SECRET", "Bkp8WTb6yRF4y0t_Few7pMETnmBGs8f-U5_IjMOstTyYyv8wJ3KURmoKPBESkav8")
os.environ.setdefault("ENVIRONMENT", "development")

from app.main import app
