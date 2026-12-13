import sys
import os
import shutil

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.abspath(os.path.join(current_dir, ".."))
backend_dir = os.path.join(root_dir, "backend")

if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Prefer PostgreSQL when configured via Vercel/cloud environment variables
pg_url = (
    os.environ.get("DATABASE_URL")
    or os.environ.get("POSTGRES_URL")
    or os.environ.get("POSTGRES_PRISMA_URL")
    or os.environ.get("POSTGRES_URL_NON_POOLING")
)

if pg_url and pg_url.startswith(("postgres://", "postgresql://", "postgresql+")):
    os.environ["DATABASE_URL"] = pg_url
else:
    # Fallback to local/ephemeral SQLite when no PostgreSQL URL is configured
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

# Auto-create tables and seed PostgreSQL on cold start if empty
if os.environ["DATABASE_URL"].startswith(("postgres://", "postgresql://", "postgresql+")):
    from sqlalchemy import inspect as sa_inspect, select as sa_select
    from app.database import Base, make_engine, make_session_factory
    from app.models import Product
    from app.seed import seed_database

    _boot_engine = make_engine(os.environ["DATABASE_URL"])
    try:
        if "products" not in set(sa_inspect(_boot_engine).get_table_names()):
            Base.metadata.create_all(bind=_boot_engine)
        with make_session_factory(_boot_engine)() as _session:
            if _session.scalar(sa_select(Product.id).limit(1)) is None:
                seed_database(_session, include_showcase=True)
                _session.commit()
    finally:
        _boot_engine.dispose()

from app.main import app
