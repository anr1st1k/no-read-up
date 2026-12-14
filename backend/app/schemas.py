"""Request/response schemas and registration input validation."""

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

LOGIN_PATTERN = re.compile(r"^[A-Za-z0-9._-]{3,32}$")
PASSWORD_PATTERN = re.compile(
    r"^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,128}$"
)


class RegisterRequest(BaseModel):
    login: str
    password: str

    @field_validator("login")
    @classmethod
    def validate_login(cls, value: str) -> str:
        if not LOGIN_PATTERN.fullmatch(value):
            raise ValueError(
                "Логин должен содержать от 3 до 32 символов: латинские буквы, "
                "цифры, точку, нижнее подчёркивание или дефис"
            )
        return value

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not PASSWORD_PATTERN.fullmatch(value):
            raise ValueError(
                "Пароль должен содержать 8–128 символов, заглавную и строчную "
                "латинские буквы, цифру и специальный символ"
            )
        return value


class LoginRequest(BaseModel):
    login: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("login")
    @classmethod
    def validate_login(cls, value: str) -> str:
        if not LOGIN_PATTERN.fullmatch(value):
            raise ValueError("Некорректный формат логина")
        return value


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    login: str
    clearance: str
    created_at: datetime


class MessageResponse(BaseModel):
    message: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
