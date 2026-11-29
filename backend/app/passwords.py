from pathlib import Path
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from dotenv import dotenv_values

project_root = Path(__file__).resolve().parents[2]
settings = dotenv_values(project_root / ".env")

_hasher = PasswordHasher(time_cost=int(settings.get("ARGON2_TIME_COST")), memory_cost=int(settings.get("ARGON2_MEMORY_COST")), parallelism=int(settings.get("ARGON2_PARALLELISM")), type=Type.ID)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        return _hasher.verify(stored_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False
