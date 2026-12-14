// Учебный mock-сервер по контракту API.md. Нужен, чтобы разрабатывать и проверять
// фронтенд без backend и базы данных. Хранит данные в памяти. Запуск: npm run mock
import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT ?? 8000);
const LEVELS = ["public", "internal", "confidential", "secret"];

const resources = [
  { id: 1, title: "demo_public", classification: "public", content: "Открытая информация для всех." },
  { id: 2, title: "demo_internal", classification: "internal", content: "Внутренние материалы организации." },
  { id: 3, title: "demo_confidential", classification: "confidential", content: "Конфиденциальный отчёт." },
  { id: 4, title: "demo_secret", classification: "secret", content: "Совершенно секретный план." },
];
// Для проверки разных допусков: логин вида "<уровень>_user" в mock получает этот уровень.
const users = new Map(); // login -> {id, password, clearance, created_at}
const tokens = new Map(); // token -> login

const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
};

function validate(login, password) {
  const errors = [];
  if (typeof login !== "string" || !/^[A-Za-z0-9._-]{3,32}$/.test(login))
    errors.push({ field: "login", message: "Логин: 3-32 символа, латинские буквы, цифры, точка, _ и -" });
  if (typeof password !== "string" || password.length < 8) errors.push({ field: "password", message: "Пароль должен быть не короче 8 символов" });
  else {
    if (password.length > 128) errors.push({ field: "password", message: "Пароль не длиннее 128 символов" });
    if (!/[A-Z]/.test(password)) errors.push({ field: "password", message: "Пароль должен содержать заглавную букву" });
    if (!/[a-z]/.test(password)) errors.push({ field: "password", message: "Пароль должен содержать строчную букву" });
    if (!/[0-9]/.test(password)) errors.push({ field: "password", message: "Пароль должен содержать цифру" });
    if (!/[^A-Za-z0-9]/.test(password)) errors.push({ field: "password", message: "Пароль должен содержать спецсимвол" });
  }
  return errors;
}

const readBody = (req) =>
  new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try { resolve(JSON.parse(data || "{}")); } catch { resolve({}); }
    });
  });

function currentUser(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  const login = m && tokens.get(m[1]);
  return login ? { login, ...users.get(login) } : null;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const path = url.pathname;
  if (req.method === "GET" && path === "/api/health") return send(res, 200, { status: "ok" });

  if (req.method === "POST" && path === "/api/register") {
    const { login, password } = await readBody(req);
    const errors = validate(login, password);
    if (errors.length) return send(res, 422, { detail: "Ошибка валидации", errors });
    if (users.has(login)) return send(res, 409, { detail: "Логин уже занят" });
    // Для демонстрации в mock допуск берётся из префикса логина (secret_ivan -> secret).
    const prefix = LEVELS.find((l) => login.toLowerCase().startsWith(l + "_"));
    users.set(login, { id: users.size + 1, password, clearance: prefix ?? "public", created_at: new Date().toISOString() });
    return send(res, 201, { message: "user создан" });
  }

  if (req.method === "POST" && path === "/api/login") {
    const { login, password } = await readBody(req);
    const u = users.get(login);
    if (!u || u.password !== password) return send(res, 401, { detail: "Неверный логин или пароль" });
    const token = crypto.randomBytes(24).toString("hex");
    tokens.set(token, login);
    return send(res, 200, { access_token: token, token_type: "bearer" });
  }

  const user = currentUser(req);
  const protectedPath = path === "/api/me" || path.startsWith("/api/resources");
  if (protectedPath && !user) return send(res, 401, { detail: "Требуется вход" });

  if (req.method === "GET" && path === "/api/me")
    return send(res, 200, { id: user.id, login: user.login, clearance: user.clearance, created_at: user.created_at });

  const can = (u, r) => LEVELS.indexOf(u.clearance) >= LEVELS.indexOf(r.classification);

  if (req.method === "GET" && path === "/api/resources")
    return send(res, 200, resources.map((r) => ({ id: r.id, title: r.title, classification: r.classification, accessible: can(user, r) })));

  const m = /^\/api\/resources\/(\d+)$/.exec(path);
  if (req.method === "GET" && m) {
    const r = resources.find((x) => x.id === Number(m[1]));
    if (!r) return send(res, 404, { detail: "Ресурс не найден" });
    if (!can(user, r)) return send(res, 403, { detail: "Недостаточно допуска для чтения этого ресурса" });
    return send(res, 200, { id: r.id, title: r.title, classification: r.classification, content: r.content });
  }

  send(res, 404, { detail: "Не найдено" });
}).listen(PORT, () => console.log(`mock API: http://localhost:${PORT}`));
