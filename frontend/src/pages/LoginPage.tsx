import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import ErrorBanner from "../components/ErrorBanner";

export default function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  if (user) return <Navigate to="/resources" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(login, password);
      navigate("/resources");
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, "Неизвестная ошибка"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card narrow">
      <h1>Вход</h1>
      <p className="lead">После входа можно проверить, какие ресурсы доступны вашему допуску.</p>
      <ErrorBanner error={error} />
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="login">Логин</label>
          <input id="login" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy || !login || !password}>
          {busy ? "Входим…" : "Войти"}
        </button>
      </form>
      <p className="alt">
        Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
      </p>
    </div>
  );
}
