# ЛР 4. Регистрация и мандатная модель доступа

Вариант 1 — мандатная модель доступа. Веб-приложение: форма регистрации на React, сервер на FastAPI, база PostgreSQL. Контракт между сайтом и сервером описан в [API.md](API.md).

## Состав проекта

```
.
├── API.md                  контракт API (frontend <-> backend)
├── docker-compose.yml      совместный запуск PostgreSQL, backend и frontend
├── .env.example            пример настроек без секретов
├── add_content.py          добавление учебных пользователей и ресурсов
├── check_db.py             проверка подключения к БД
├── backend/                FastAPI, модели SQLAlchemy, миграции Alembic, тесты
│   ├── app/                access.py (can_read), passwords.py (Argon2id), models/
│   ├── alembic/            миграции users и resources
│   └── tests/
├── frontend/               сайт на React + TypeScript + Vite
│   ├── src/pages/          RegisterPage, LoginPage, ResourcesPage
│   ├── src/components/     форма-подсказки, баннер ошибок, шкала уровней
│   ├── src/lib/            api.ts (запросы), auth.tsx, validation.ts, levels.ts
│   ├── mock/server.mjs     mock-API для разработки без backend
│   ├── Dockerfile          сборка React + раздача через nginx
│   └── nginx.conf          проксирование /api на backend
└── docs/screenshots/       скриншоты интерфейса               ! ИХ ЕЩЕ НЕТ
```

## Быстрый старт

```bash
cp .env.example .env     # заменить CHANGE_ME на свой пароль
docker compose up --build
```

После запуска: сайт — <http://localhost:8080>, backend — <http://localhost:8000>.

Docker Compose запускает три сервиса: `db`, `backend` и `frontend`. Когда PostgreSQL готов принимать подключения, в контейнере `backend` сначала выполняются миграции Alembic, затем запускается FastAPI. Сервер подключается к базе по адресу `db:5432`. PostgreSQL хранит данные в томе `postgres_data`.

## Frontend

Сайт на React 18, TypeScript и Vite, маршрутизация — React Router. Все запросы идут на относительный адрес `/api`. 

| Страница | Что делает |
|---|---|
| `/register` | Форма `login` и `password`, `POST /api/register`. Показывает успех либо причину ошибки |
| `/login` | Вход, `POST /api/login`, токен хранится в `sessionStorage` и передаётся как `Authorization: Bearer` |
| `/resources` | Допуск текущего пользователя, шкала уровней, список ресурсов и результат проверки доступа |

### Как показываются ошибки

| Ответ сервера              | Что видит пользователь                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `422`                      | Красный блок со списком ошибок по полям, сообщения также под полями `login` и `password` |
| `409`                      | «Логин уже занят» (текст из `detail`)                                                    |
| `401` при входе            | «Неверный логин или пароль»                                                              |
| `401` на странице ресурсов | Сессия сбрасывается, переход на `/login`                                                 |
| `403` при открытии ресурса | Блок «Доступ запрещён» с причиной и сравнением допуска с уровнем ресурса                 |
| сервер недоступен          | «Нет связи с сервером»                                                                   |

Поддерживаются оба формата ошибки 422: из [API.md](API.md) (`errors: [{field, message}]`) и стандартный FastAPI (`detail: [{loc, msg}]`).

Под полями формы показан чек-лист требований к логину и паролю. 

### Демонстрация мандатной модели

На странице `/resources` для текущего пользователя показаны:

- шкала `public < internal < confidential < secret` с выделенным допуском;
- список ресурсов с признаком `accessible`, который присылает сервер;
- кнопка «Открыть» у **каждого** ресурса, в том числе недоступного. Запрос уходит на сервер, и пользователь видит `200` с содержимым либо `403`. Так видно, что решение принимает backend, а не интерфейс;
- журнал последних проверок со статусами ответа.

Скриншоты: [docs/screenshots](docs/screenshots).

### Запуск frontend отдельно

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, /api проксируется на http://localhost:8000
npm test           
npm run build      
```

Без backend можно запустить mock-сервер по контракту [API.md](API.md):

```bash
npm run mock       # http://localhost:8000, данные в памяти
```

В mock допуск нового пользователя берётся из префикса логина: `secret_ivan` получит `secret`, `internal_anna` — `internal`, остальные — `public`. Настоящий backend всегда выдаёт новому пользователю `public`. Другой адрес backend задаётся так: `VITE_API_TARGET=http://host:port npm run dev`.

## Мандатная модель: уровни и правило

Уровни по возрастанию: `public` (открытый) < `internal` (внутренний) < `confidential` (конфиденциальный) < `secret` (секретный).

Правило «не читать вверх»: backend разрешает чтение ресурса, если **допуск пользователя не ниже уровня секретности ресурса** (функция `can_read` в `backend/app/access.py`). Неизвестный уровень приводит к отказу. Новый пользователь получает `public`. Если допуска не хватает, сервер отвечает `403`, если ресурса нет — `404`.

| Допуск пользователя | Может читать |
|---|---|
| `public` | public |
| `internal` | public, internal |
| `confidential` | public, internal, confidential |
| `secret` | все уровни |

## Примеры запросов (curl)

Адрес сервера — `http://localhost:8000`, через сайт — `http://localhost:8080`.

```bash
# Регистрация -> 201 {"message": "user создан"}
curl -i -X POST http://localhost:8000/api/register \
  -H 'Content-Type: application/json' \
  -d '{"login": "student_demo", "password": "Str0ng!Pass"}'

# Слабый пароль -> 422 со списком ошибок по полям
curl -i -X POST http://localhost:8000/api/register \
  -H 'Content-Type: application/json' \
  -d '{"login": "student_demo", "password": "weakpass"}'

# Повтор того же логина -> 409
curl -i -X POST http://localhost:8000/api/register \
  -H 'Content-Type: application/json' \
  -d '{"login": "student_demo", "password": "Str0ng!Pass"}'

# Вход -> {"access_token": "...", "token_type": "bearer"}
curl -s -X POST http://localhost:8000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"login": "student_demo", "password": "Str0ng!Pass"}'

# Дальше TOKEN — значение access_token
curl -s http://localhost:8000/api/me -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8000/api/resources -H "Authorization: Bearer $TOKEN"

# 200, если допуска достаточно, иначе 403
curl -i http://localhost:8000/api/resources/1 -H "Authorization: Bearer $TOKEN"
```

## Проверка основных сценариев вручную

1. Открыть `/register`, ввести логин `student_demo` и пароль `weakpass`, отправить — появится `422` со списком недостающих требований.
2. Ввести пароль `Str0ng!Pass` — «Регистрация прошла успешно».
3. Отправить ту же форму ещё раз — ошибка `409` «Логин уже занят».
4. Войти на `/login`. На `/resources` нажать «Открыть» у `demo_public` — `200` и содержимое.
5. Нажать «Открыть» у `demo_internal` — `403`, так как допуск `public` ниже `internal`.
6. Изменить допуск пользователя в БД и повторить шаг 5 (см. ниже).

Ресурсы для шагов 4–5 создаются так (после миграций, из корня репозитория):

```bash
python add_content.py -R "demo_public public Открытая информация"
python add_content.py -R "demo_internal internal Внутренние материалы"
python add_content.py -R "demo_secret secret Секретный план"
```

Повышение допуска пользователя:

```bash
docker compose exec -T db psql -U app -d no_read_up \
  -c "UPDATE users SET clearance='internal' WHERE login='student_demo';"
```

После этого нужно войти заново, чтобы интерфейс запросил актуальный допуск.

## Безопасность: что сделано

- Пароль хранится только в виде хэша Argon2id с солью; параметры `ARGON2_TIME_COST`, `ARGON2_MEMORY_COST`, `ARGON2_PARALLELISM` вынесены в `.env`.
- Пароль не возвращается в ответах API и не выводится в логи.
- Логин уникален (уникальный индекс в БД), дубликат даёт `409`.
- Допуск и уровень ресурса ограничены `CHECK`-ограничениями в БД.
- Решение о доступе принимает **backend** (`can_read`); интерфейс только показывает ответ сервера. Скрыть или отключить кнопку на сайте недостаточно, поэтому «Открыть» доступна для любого ресурса.
- Для ресурсов нужен токен `Authorization: Bearer`; без него или с истёкшим токеном сервер отвечает `401`.
- Frontend хранит токен в `sessionStorage` (очищается при закрытии вкладки), React экранирует выводимое содержимое, пароль очищается из формы после успешной регистрации и не сохраняется на клиенте.
- В репозитории только `.env.example` без реальных секретов, `.env` в `.gitignore`.

## Требования для локальной работы с БД

- Docker Engine
- Docker Compose
- Python 3.14
- Node.js 22 и npm (для frontend)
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

## Запуск тестов

Команды выполняются из корня репозитория с активным виртуальным окружением.

```bash
python -m pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
```

Эта команда запускает все тесты backend. Чтобы проверить только правило мандатного доступа, выполните

```bash
python -m pytest backend/tests/test_access.py -q
```

Тесты `can_read` проверяют все 16 сочетаний уровней и два случая с неизвестным уровнем. Для запуска этих тестов PostgreSQL не требуется.

## Остановка и хранение данных

```bash
docker compose down
```

Данные PostgreSQL сохраняются в именованном томе `postgres_data`. Команда `docker compose down -v` удаляет этот том вместе с данными.

## Вклад участников

- Backend и безопасность — FastAPI, проверки логина и пароля, журнал событий, автотесты.
- База данных, доступ, Docker — PostgreSQL, модели, миграции, мандатная проверка `can_read`, упаковка в Docker Compose.
- Frontend и документация — сайт на React (`frontend/`), показ ошибок, демонстрация допуска, этот README и скриншоты.
