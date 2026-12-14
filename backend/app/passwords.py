"""Argon2id password hashing helpers.

argon2-cffi generates a fresh random salt for every hash and stores the salt and
work parameters inside the encoded hash string.
"""

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from .config import ARGON2_MEMORY_COST, ARGON2_PARALLELISM, ARGON2_TIME_COST

_hasher = PasswordHasher(
    time_cost=ARGON2_TIME_COST,
    memory_cost=ARGON2_MEMORY_COST,
    parallelism=ARGON2_PARALLELISM,
    type=Type.ID,
)


def hash_password(password: str) -> str:
    """Return an Argon2id hash; the plaintext password is never persisted."""
    return _hasher.hash(password)


def verify_password(password: str, stored_hash: str) -> bool:
    """Check a password without exposing hash/parser errors to the caller."""
    try:
        return _hasher.verify(stored_hash, password)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def password_needs_rehash(stored_hash: str) -> bool:
    """Report whether a stored hash uses parameters older than current settings."""
    try:
        return _hasher.check_needs_rehash(stored_hash)
    except InvalidHashError:
        return True
