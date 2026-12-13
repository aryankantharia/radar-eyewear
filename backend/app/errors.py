import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

logger = logging.getLogger("radar")


class APIError(Exception):
    def __init__(self, status_code: int, code: str, message: str, details=None):
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(APIError)
    async def api_error(_request: Request, error: APIError):
        headers = {"WWW-Authenticate": "Bearer"} if error.status_code == 401 else {}
        if error.status_code == 429:
            headers["Retry-After"] = str((error.details or {}).get("retryAfter", 60))
        return JSONResponse(
            status_code=error.status_code,
            content={"code": error.code, "message": error.message, "details": error.details},
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, error: RequestValidationError):
        # Never echo input: it may contain passwords, tokens, addresses or face data.
        details = [{"field": ".".join(map(str, e["loc"])), "message": e["msg"], "type": e["type"]}
                   for e in error.errors()]
        return JSONResponse(status_code=422, content={
            "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": details,
        })

    @app.exception_handler(HTTPException)
    async def http_error(_request: Request, error: HTTPException):
        return JSONResponse(status_code=error.status_code, content={
            "code": "NOT_FOUND" if error.status_code == 404 else "HTTP_ERROR",
            "message": str(error.detail), "details": None,
        }, headers=error.headers)

    @app.exception_handler(OperationalError)
    async def database_busy(_request: Request, _error: OperationalError):
        return JSONResponse(status_code=503, content={
            "code": "DATABASE_UNAVAILABLE", "message": "Database temporarily unavailable; retry shortly",
            "details": None,
        }, headers={"Retry-After": "1"})

    @app.exception_handler(Exception)
    async def unexpected_error(_request: Request, error: Exception):
        # Exception class only; SQL parameters and request bodies may contain private data.
        logger.error("Unhandled API error: %s", type(error).__name__)
        return JSONResponse(status_code=500, content={
            "code": "INTERNAL_ERROR", "message": "An unexpected error occurred", "details": None,
        })
