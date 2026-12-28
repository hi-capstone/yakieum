from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.db import get_db

app = FastAPI()

@app.get("/health")
def health():
    return {"data": {"status": "ok"}}

@app.get("/health/db")
def health_db(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"data": {"db": "ok"}}