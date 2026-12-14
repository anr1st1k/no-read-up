"""Application settings loaded from the repository's .env file."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# config.py is in <repo>/backend/app; the project root is two levels up.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env", override=False)

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
PORT = int(os.getenv("PORT", "8000"))
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(PROJECT_ROOT / 'no_read_up_dev.db').as_posix()}",
)
HASH_SCHEME = os.getenv("HASH_SCHEME", "argon2id").strip().lower()

ARGON2_TIME_COST = int(os.getenv("ARGON2_TIME_COST", "3"))
ARGON2_MEMORY_COST = int(os.getenv("ARGON2_MEMORY_COST", "65536"))
ARGON2_PARALLELISM = int(os.getenv("ARGON2_PARALLELISM", "4"))

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-this-secret-before-deployment")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

if HASH_SCHEME != "argon2id":
    raise RuntimeError("Для этой лабораторной работы HASH_SCHEME должен быть argon2id")

if ARGON2_TIME_COST < 1:
    raise RuntimeError("ARGON2_TIME_COST должен быть не меньше 1")
if ARGON2_MEMORY_COST < 8 * ARGON2_PARALLELISM:
    raise RuntimeError("ARGON2_MEMORY_COST должен быть не меньше 8 * ARGON2_PARALLELISM")
if ARGON2_PARALLELISM < 1:
    raise RuntimeError("ARGON2_PARALLELISM должен быть не меньше 1")
if ACCESS_TOKEN_EXPIRE_MINUTES < 1:
    raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES должен быть положительным")
if APP_ENV == "production" and (
    not SECRET_KEY or SECRET_KEY.startswith("CHANGE_ME") or "dev-only" in SECRET_KEY
):
    raise RuntimeError("В production необходимо задать собственный SECRET_KEY")
