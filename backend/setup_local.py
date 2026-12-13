"""Generate local configuration without printing secrets or overwriting a file."""
import secrets
from pathlib import Path


def main() -> None:
    directory = Path(__file__).resolve().parent
    target = directory / ".env"
    if target.exists():
        print(".env already exists; left unchanged.")
        return
    contents = (directory / ".env.example").read_text(encoding="utf-8")
    contents = contents.replace("JWT_SECRET=\n", f"JWT_SECRET={secrets.token_urlsafe(48)}\n")
    with target.open("x", encoding="utf-8") as stream:
        stream.write(contents)
    try:
        target.chmod(0o600)
    except OSError:
        pass
    print("Created .env with a random signing secret. Next: alembic upgrade head")


if __name__ == "__main__":
    main()
