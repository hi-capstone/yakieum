from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.db import get_db
from app.errors import register_error_handlers 
from app.routers import auth

app = FastAPI()
register_error_handlers(app)
app.include_router(auth.router)

@app.get("/health")
def health():
    return {"data": {"status": "ok"}}

@app.get("/health/db")
def health_db(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"data": {"db": "ok"}}