"""Explicit administrator provisioning; no seeded admin credentials."""
import argparse
import getpass

from pydantic import ValidationError
from sqlalchemy import select

from app.auth import hash_password
from app.config import Settings
from app.database import make_engine, make_session_factory
from app.models import User
from app.routes.auth import RegisterInput


def create_admin() -> None:
    name = input("Administrator name: ")
    email = input("Administrator email: ")
    password = getpass.getpass("Password (10–128 characters): ")
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")
    try:
        payload = RegisterInput(name=name, email=email, password=password)
    except ValidationError as error:
        messages = [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in error.errors()]
        raise SystemExit("Invalid input: " + "; ".join(messages)) from None
    settings = Settings()
    settings.validate_secret()
    engine = make_engine(settings.database_url)
    try:
        with make_session_factory(engine)() as db:
            if db.scalar(select(User).where(User.email == str(payload.email))) is not None:
                raise SystemExit("That email already exists. No role or password was changed.")
            db.add(User(name=payload.name, email=str(payload.email),
                        password_hash=hash_password(payload.password), role="admin"))
            db.commit()
        print("Administrator created. Sign in using the website or /api/auth/login.")
    finally:
        engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["create-admin"])
    parser.parse_args()
    create_admin()


if __name__ == "__main__":
    main()
