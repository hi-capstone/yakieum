from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from app import error_codes as E

class AppError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message

def error_response(status, code, message, details=None):
    error = {"code": code, "message": message}
    if details:
        error["details"] = details
    return JSONResponse(status_code=status, content={"error": error})

def to_detail(e):
    if e["type"] == "missing":
        reason = "필수 항목이에요."
    elif e["type"] == "value_error":
        reason = e["msg"].removeprefix("Value error, ")
    else:
        reason = "입력 형식을 확인해 주세요."
    return {"field": ".".join(str(x) for x in e["loc"][1:]), "reason": reason}

def register_error_handlers(app: FastAPI):
    @app.exception_handler(AppError)
    async def app_error(request, exc):
        return error_response(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        details = [to_detail(e) for e in exc.errors()]
        return error_response(*E.VALIDATION_ERROR, details=details)

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return error_response(exc.status_code, "HTTP_ERROR", str(exc.detail))

    @app.exception_handler(Exception)
    async def unknown_error(request, exc):
        return error_response(*E.INTERNAL_ERROR)