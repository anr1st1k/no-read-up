# ЛР 4. Регистрация и мандатная модель доступа

Вариант 1. Соглашение об API описано в [API.md](API.md).

## Текущее состояние

Настроен запуск PostgreSQL через Docker Compose. Добавлены модели пользователей и ресурсов, миграции Alembic, хэширование паролей Argon2id, проверка допуска и скрипт для добавления учебных данных.

## Требования

- Docker Engine
- Docker Compose
- Python 3.14
- Системная библиотека `libpq` для Psycopg

## Запуск базы данных

Все команды выполняются из корня репозитория.

При первом запуске файл `.env` создаётся из примера.

```bash
cp .env.example .env
```

В `.env` значение `CHANGE_ME` заменяется на локальный пароль в `POSTGRES_PASSWORD` и `DATABASE_URL`. Специальные символы в пароле для `DATABASE_URL` кодируются, например `@` записывается как `%40`.

Файл `.env` игнорируется Git.

```bash
docker compose up -d db
docker compose ps
```

При запуске Python с компьютера база доступна по адресу `127.0.0.1:5433`. Внутри контейнера PostgreSQL использует порт `5432`.

## Проверка подключения и применение миграций

Создание виртуального окружения и установка зависимостей:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
```

Проверка подключения к PostgreSQL:

```bash
python check_db.py
```

При успешном подключении скрипт выводит `1`. SQLAlchemy и Alembic используют `DATABASE_URL` из `.env`.

Применение миграций и проверка текущей ревизии:

```bash
python -m alembic -c backend/alembic.ini upgrade head
python -m alembic -c backend/alembic.ini current
```

Миграции создают таблицы `users` и `resources`. Метка `(head)` в выводе `current` означает, что база дошла до последней ревизии.

## Учебные данные

После применения миграций учебные записи добавляются через `add_content.py`.

```bash
python add_content.py -U "student_demo public"
python add_content.py -R "demo_public public Учебный ресурс"
python add_content.py -R "demo_internal internal Внутренний учебный ресурс"
```

При добавлении пользователя пароль запрашивается в терминале. Логин должен быть уникальным.

Проверка записей с настройками из `.env.example`:

```bash
docker compose exec -T db psql -U app -d no_read_up \
  -c "SELECT id, login, clearance FROM users ORDER BY id;" \
  -c "SELECT id, title, classification FROM resources ORDER BY id;"
```

## Проверка доступа

Уровни допуска и секретности расположены по возрастанию: `public`, `internal`, `confidential`, `secret`.

Функция `can_read` разрешает чтение, если допуск пользователя равен уровню ресурса или выше. Например, для пользователя с допуском `public` чтение `demo_public` разрешено, а чтение `demo_internal` запрещено.

## Безопасность

Пароли сохраняются в виде хэшей Argon2id. Параметры хэширования задаются в `.env` переменными `ARGON2_TIME_COST`, `ARGON2_MEMORY_COST` и `ARGON2_PARALLELISM`.

## Запуск тестов

Команды выполняются из корня репозитория с активным виртуальным окружением.

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
```

Тесты `can_read` проверяют все 16 сочетаний уровней и два случая с неизвестным уровнем. Для запуска этих тестов PostgreSQL не требуется.

## Остановка и хранение данных

```bash
docker compose down
```

Данные PostgreSQL сохраняются в именованном томе `postgres_data`. Команда `docker compose down -v` удаляет этот том вместе с данными.
