from sqlalchemy import select

from backend.app.models.user import User
from backend.app.passwords import verify_password


def test_successful_registration_stores_only_argon2id_hash(client, db_session):
    password = "Str0ng!Pass"
    response = client.post(
        "/api/register",
        json={"login": "student_1", "password": password},
    )

    assert response.status_code == 201
    assert response.json() == {"message": "user создан"}
    user = db_session.scalar(select(User).where(User.login == "student_1"))
    assert user is not None
    assert user.clearance == "public"
    assert user.password_hash != password
    assert user.password_hash.startswith("$argon2id$")
    assert verify_password(password, user.password_hash) is True


def test_duplicate_login_returns_409(client):
    payload = {"login": "same.login", "password": "Str0ng!Pass"}

    first = client.post("/api/register", json=payload)
    second = client.post("/api/register", json=payload)

    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["detail"] == "Этот логин уже занят"


def test_weak_password_returns_422_with_field_error(client):
    response = client.post(
        "/api/register",
        json={"login": "student_2", "password": "password"},
    )

    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Ошибка валидации"
    assert any(error["field"] == "password" for error in body["errors"])


def test_login_returns_bearer_token_and_me_returns_user(client):
    client.post(
        "/api/register",
        json={"login": "student_3", "password": "Str0ng!Pass"},
    )

    login_response = client.post(
        "/api/login",
        json={"login": "student_3", "password": "Str0ng!Pass"},
    )
    assert login_response.status_code == 200
    token_data = login_response.json()
    assert token_data["token_type"] == "bearer"
    assert token_data["access_token"]

    me_response = client.get(
        "/api/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_response.status_code == 200
    assert me_response.json()["login"] == "student_3"
    assert me_response.json()["clearance"] == "public"
    assert "password_hash" not in me_response.json()


def test_login_with_wrong_password_returns_401(client):
    client.post(
        "/api/register",
        json={"login": "student_4", "password": "Str0ng!Pass"},
    )
    response = client.post(
        "/api/login",
        json={"login": "student_4", "password": "Wrong!Pass1"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Неверный логин или пароль"


def test_structured_audit_log_does_not_serialize_password():
    import logging

    from backend.app.logging_config import JsonFormatter

    record = logging.LogRecord(
        name="app.audit", level=logging.INFO, pathname="", lineno=0,
        msg="registration_succeeded", args=(), exc_info=None,
    )
    record.event = "registration_succeeded"
    record.login = "student_5"
    record.password = "DoNotLog!123"

    line = JsonFormatter().format(record)
    assert '"event":"registration_succeeded"' in line
    assert '"login":"student_5"' in line
    assert "DoNotLog!123" not in line
    assert '"password"' not in line
