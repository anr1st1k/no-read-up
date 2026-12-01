from dotenv import dotenv_values
from pathlib import Path
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session

project_root = Path(__file__).resolve().parents[2]
settings = dotenv_values(project_root / ".env")

url = settings.get("DATABASE_URL")

eng = create_engine(url)

def get_db():
    with Session(eng) as session:
        yield session


