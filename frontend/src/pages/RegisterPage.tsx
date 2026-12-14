import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { loginRules, passwordRules } from "../lib/validation";
import ErrorBanner from "../components/ErrorBanner";
import RuleList from "../components/RuleList";

export default function RegisterPage() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fieldMsg = (field: string) =>
    error?.fieldErrors.filter((e) => e.field === field).map((e) => e.message) ?? [];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.register(login, password);
      setSuccess(res.message);
      setPassword("");
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, "Неизвестная ошибка"));
    } finally {
      setBusy(false);
    }
  }

  const loginErr = fieldMsg("login");
  const pwdErr = fieldMsg("password");

  return (
    <div className="card narrow">
      <h1>Регистрация</h1>
      <p className="lead">Новый пользователь получает допуск <code>public</code>.</p>

      {success && (
        <div className="alert alert-ok" role="status">
          <strong>Регистрация прошла успешно</strong>
          <p>
            Сервер ответил: «{success}». Теперь можно <Link to="/login">войти</Link>.
          </p>
        </div>
      )}
      <ErrorBanner error={error} />

      <form onSubmit={onSubmit} noValidate>
        <div className={`field ${loginErr.length ? "has-error" : ""}`}>
          <label htmlFor="login">Логин</label>
          <input
            id="login"
            name="login"
            autoComplete="username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            aria-invalid={loginErr.length > 0}
            aria-describedby="login-rules"
          />
          {loginErr.map((m) => (
            <p className="field-error" key={m}>{m}</p>
          ))}
          <div id="login-rules">
            <RuleList rules={loginRules(login)} touched={login.length > 0} />
          </div>
        </div>

        <div className={`field ${pwdErr.length ? "has-error" : ""}`}>
          <label htmlFor="password">Пароль</label>
          <div className="pwd-row">
            <input
              id="password"
              name="password"
              type={showPwd ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={pwdErr.length > 0}
              aria-describedby="pwd-rules"
            />
            <button type="button" className="btn btn-ghost" onClick={() => setShowPwd((v) => !v)}>
              {showPwd ? "Скрыть" : "Показать"}
            </button>
          </div>
          {pwdErr.map((m) => (
            <p className="field-error" key={m}>{m}</p>
          ))}
          <div id="pwd-rules">
            <RuleList rules={passwordRules(password)} touched={password.length > 0} />
          </div>
        </div>

        <p className="hint">
          Подсказки выше помогают заполнить форму, но не блокируют отправку: окончательную проверку выполняет сервер.
        </p>
        <button className="btn btn-primary" type="submit" disabled={busy || !login || !password}>
          {busy ? "Отправляем…" : "Зарегистрироваться"}
        </button>
      </form>

      <p className="alt">
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </div>
  );
}
