from typing import Literal

from fastapi import Request
from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./radar.db"
    jwt_secret: SecretStr = SecretStr("")
    jwt_issuer: str = "radar-api"
    jwt_audience: str = "radar-web"
    access_token_minutes: int = Field(default=15, ge=1, le=60)
    refresh_token_days: int = Field(default=7, ge=1, le=30)
    cors_origins: list[str] = ["http://127.0.0.1:5173", "http://localhost:5173"]
    cookie_secure: bool = False
    refresh_cookie_name: str = "radar_refresh"
    auth_rate_limit: int = Field(default=10, ge=1, le=1000)
    auth_rate_window_seconds: int = Field(default=60, ge=1, le=3600)
    shipping_paise: int = Field(default=76800, ge=0, le=10000000)
    free_shipping_threshold_paise: int = Field(default=1440000, ge=0, le=100000000)
    tax_basis_points: int = Field(default=800, ge=0, le=10000)

    @field_validator("cors_origins")
    @classmethod
    def explicit_origins(cls, values: list[str]) -> list[str]:
        from urllib.parse import urlparse

        for value in values:
            parsed = urlparse(value)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path:
                raise ValueError("CORS origins must be explicit HTTP(S) origins without paths")
        return values

    @model_validator(mode="after")
    def production_settings(self) -> "Settings":
        if self.environment == "production":
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production")
            if any(not origin.startswith("https://") for origin in self.cors_origins):
                raise ValueError("Production CORS origins must use HTTPS")
        return self

    def validate_secret(self) -> None:
        if len(self.jwt_secret.get_secret_value().encode()) < 32:
            raise ValueError("Set JWT_SECRET to at least 32 random bytes; run python setup_local.py")


def get_settings(request: Request) -> Settings:
    return request.app.state.settings
