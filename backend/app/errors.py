from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

class AppError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message

def error_response(status, code, message):
    return JSONResponse(status_code=status,
                        content={"error": {"code": code, "message": message}})

def register_error_handlers(app: FastAPI):
    @app.exception_handler(AppError)
    async def app_error(request, exc):
        return error_response(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        return error_response(422, "VALIDATION_ERROR", "입력값을 확인해 주세요.")

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return error_response(exc.status_code, "HTTP_ERROR", str(exc.detail))

    @app.exception_handler(Exception)
    async def unknown_error(request, exc):
        return error_response(500, "INTERNAL_ERROR", "서버 오류가 발생했어요.")