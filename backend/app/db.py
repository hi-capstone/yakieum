from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.config import settings

url = settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine)

def get_db():
    with SessionLocal() as db:
        yield db