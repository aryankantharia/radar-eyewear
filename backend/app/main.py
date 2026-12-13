"""Application composition; tables are managed exclusively by Alembic."""
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from starlette.datastructures import Headers

from app.auth import admin_user, hash_password
from app.config import Settings
from app.database import get_db, make_engine, make_session_factory
from app.errors import install_error_handlers
from app.models import Order, OrderItem, Product, User, Variant
from app.routes import admin, auth, catalogue, orders, recommendations
from app.schemas import APIModel


class JSONCORSMiddleware(CORSMiddleware):
    def preflight_response(self, request_headers: Headers):
        response = super().preflight_response(request_headers)
        if response.status_code >= 400:
            return JSONResponse(
                status_code=response.status_code,
                content={"code": "CORS_REJECTED", "message": "CORS request is not allowed", "details": None},
                headers={key: value for key, value in response.headers.items()
                         if key.lower() not in {"content-length", "content-type"}},
            )
        return response


class HealthOut(APIModel):
    status: str
    currency: str


class RecentOrder(APIModel):
    id: str
    total_paise: int
    created_at: datetime


class OverviewOut(APIModel):
    counts: dict[str, int]
    recent_orders: list[RecentOrder]


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    engine = make_engine(settings.database_url)

    @asynccontextmanager
    async def lifespan(_application: FastAPI):
        settings.validate_secret()
        # Fail early if migrations have not been applied. Never auto-create tables.
        try:
            with engine.connect() as connection:
                connection.execute(select(Product.id).limit(1))
        except Exception:
            engine.dispose()
            raise RuntimeError("Database is unavailable or not migrated; run alembic upgrade head") from None

        # Automatically seed default admin in non-test environments if not already present
        if settings.environment != "test":
            try:
                session_maker = make_session_factory(engine)
                with session_maker() as db:
                    admin_account = db.scalar(select(User).where(User.role == "admin"))
                    if not admin_account:
                        admin_account = User(
                            name="Radar Admin",
                            email="admin@radar.com",
                            password_hash=hash_password("AdminRadar2026!"),
                            role="admin",
                        )
                        db.add(admin_account)
                        db.commit()
            except Exception:
                pass

        yield
        engine.dispose()

    application = FastAPI(
        title="Radar API", version="1.0.0",
        description="INR eyewear catalogue, accounts, mock checkout and recommendations.",
        docs_url="/api/docs", redoc_url="/api/redoc", openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    application.state.settings = settings
    application.state.engine = engine
    application.state.session_factory = make_session_factory(engine)
    install_error_handlers(application)
    application.add_middleware(
        JSONCORSMiddleware, allow_origins=settings.cors_origins,
        allow_origin_regex=r"^https:\/\/.*\.vercel\.app$",
        allow_credentials=True, allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
        expose_headers=["Retry-After"], max_age=600,
    )

    @application.middleware("http")
    async def rewrite_api_path(request, call_next):
        path = request.scope.get("path", "")
        if not path.startswith("/api") and not path.startswith("/_test") and not path.startswith("/docs") and not path.startswith("/openapi"):
            if any(getattr(r, "path", "") == f"/api{path}" for r in application.routes):
                request.scope["path"] = f"/api{path}"
        return await call_next(request)

    @application.middleware("http")
    async def response_headers(request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path.startswith(("/api/auth", "/api/orders", "/api/admin", "/api/demo")):
            response.headers["Cache-Control"] = "no-store"
        if settings.environment == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response

    application.include_router(catalogue.router)
    application.include_router(auth.router)
    application.include_router(orders.router)
    application.include_router(recommendations.router)
    application.include_router(admin.router)

    @application.get("/api/health", response_model=HealthOut, tags=["operations"])
    def health(db: Annotated[Session, Depends(get_db)]):
        db.execute(select(Product.id).limit(1))
        return HealthOut(status="ok", currency="INR")

    @application.get("/api/demo/overview", response_model=OverviewOut, tags=["admin"])
    def overview(
        db: Annotated[Session, Depends(get_db)],
        _admin: Annotated[User, Depends(admin_user)],
    ):
        """Legacy diagnostic path retained; now requires an administrator."""
        counts = {
            model.__tablename__: db.scalar(select(func.count()).select_from(model)) or 0
            for model in (Product, Variant, Order, OrderItem)
        }
        recent = db.scalars(select(Order).order_by(Order.created_at.desc(), Order.id).limit(10)).all()
        return OverviewOut(counts=counts, recent_orders=[RecentOrder.model_validate(order) for order in recent])

    return application


app = create_app()
