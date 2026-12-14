"""FastAPI endpoints for registration, login and the No-Read-Up demo API."""

from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from .access import can_read
from .db import get_db
from .logging_config import audit_logger
from .models.resource import Resource
from .models.user import User
from .passwords import hash_password, verify_password
from .schemas import (
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from .security import create_access_token, decode_access_token

app = FastAPI(
    title="No-Read-Up API",
    version="1.0.0",
    description="Регистрация, аутентификация и демонстрация мандатного доступа.",
)


def _validation_message(error: dict) -> str:
    message = str(error.get("msg", "Некорректное значение"))
    prefix = "Value error, "
    return message[len(prefix):] if message.startswith(prefix) else message


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return the frontend's agreed 422 format; never log submitted values."""
    safe_errors: list[dict[str, str]] = []
    fields: set[str] = set()

    for error in exc.errors():
        location = error.get("loc", ())
        field = str(location[-1]) if location else "body"
        fields.add(field)
        safe_errors.append({"field": field, "message": _validation_message(error)})

    audit_logger.error(
        "request_validation_failed",
        extra={
            "event": "validation_failed",
            "endpoint": request.url.path,
            "fields": sorted(fields),
        },
    )
    return JSONResponse(
        status_code=422,
        content={"detail": "Ошибка валидации", "errors": safe_errors},
    )


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user from Authorization: Bearer <token>."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется вход в систему",
            headers={"WWW-Authenticate": "Bearer"},
        )

    scheme, separator, token = authorization.partition(" ")
    if not separator or scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется токен Bearer",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = decode_access_token(token.strip())
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Токен недействителен или истёк",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Пользователь не найден",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/api/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> MessageResponse:
    """Create an account after server-side validation and Argon2id hashing."""
    existing = db.scalar(select(User).where(User.login == payload.login))
    if existing is not None:
        audit_logger.info(
            "registration_rejected_duplicate_login",
            extra={"event": "registration_duplicate_login", "login": payload.login},
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Этот логин уже занят",
        )

    user = User(login=payload.login, password_hash=hash_password(payload.password))
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        # Handles a race where two requests passed the pre-check simultaneously.
        db.rollback()
        existing = db.scalar(select(User).where(User.login == payload.login))
        if existing is not None:
            audit_logger.info(
                "registration_rejected_duplicate_login",
                extra={"event": "registration_duplicate_login", "login": payload.login},
            )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Этот логин уже занят",
            )
        audit_logger.error(
            "registration_database_error",
            extra={"event": "registration_database_error", "reason": "integrity_error"},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Не удалось создать пользователя",
        ) from None
    except SQLAlchemyError:
        db.rollback()
        audit_logger.error(
            "registration_database_error",
            extra={"event": "registration_database_error", "reason": "database_error"},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Не удалось создать пользователя",
        ) from None

    audit_logger.info(
        "registration_succeeded",
        extra={
            "event": "registration_succeeded",
            "login": user.login,
            "user_id": user.id,
        },
    )
    return MessageResponse(message="user создан")


@app.post("/api/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Authenticate without revealing whether the login or password was wrong."""
    user = db.scalar(select(User).where(User.login == payload.login))
    if user is None or not verify_password(payload.password, user.password_hash):
        audit_logger.info(
            "login_failed",
            extra={"event": "login_failed", "login": payload.login},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный логин или пароль",
            headers={"WWW-Authenticate": "Bearer"},
        )

    audit_logger.info(
        "login_succeeded",
        extra={"event": "login_succeeded", "login": user.login, "user_id": user.id},
    )
    return TokenResponse(access_token=create_access_token(user.id))


@app.get("/api/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@app.get("/api/resources")
def list_resources(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    """List resource metadata; the access decision is computed on the backend."""
    resources = db.scalars(select(Resource).order_by(Resource.id)).all()
    return [
        {
            "id": resource.id,
            "title": resource.title,
            "classification": resource.classification,
            "accessible": can_read(current_user.clearance, resource.classification),
        }
        for resource in resources
    ]


@app.get("/api/resources/{resource_id}")
def get_resource(
    resource_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    resource = db.get(Resource, resource_id)
    if resource is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ресурс не найден",
        )

    if not can_read(current_user.clearance, resource.classification):
        audit_logger.info(
            "resource_access_denied",
            extra={
                "event": "resource_access_denied",
                "user_id": current_user.id,
                "resource_id": resource.id,
                "clearance": current_user.clearance,
                "classification": resource.classification,
            },
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Недостаточно допуска для чтения ресурса",
        )

    return {
        "id": resource.id,
        "title": resource.title,
        "classification": resource.classification,
        "content": resource.content,
    }
