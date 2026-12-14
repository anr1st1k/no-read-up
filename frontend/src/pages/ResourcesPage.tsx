import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, ApiError, type ResourceItem } from "../lib/api";
import { useAuth } from "../lib/auth";
import { levelLabel } from "../lib/levels";
import ErrorBanner from "../components/ErrorBanner";
import LevelBadge from "../components/LevelBadge";
import LevelLadder from "../components/LevelLadder";

interface Attempt {
  n: number;
  id: number;
  title: string;
  classification: string;
  granted: boolean;
  status: number;
  content?: string;
  message?: string;
}

export default function ResourcesPage() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<ResourceItem[] | null>(null);
  const [listError, setListError] = useState<ApiError | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [counter, setCounter] = useState(0);

  // Истёкший или недействительный токен — возвращаем на страницу входа.
  const handleAuthFail = useCallback(
    (e: ApiError) => {
      if (e.status === 401) {
        signOut();
        navigate("/login", { replace: true });
        return true;
      }
      return false;
    },
    [navigate, signOut],
  );

  const load = useCallback(() => {
    setListError(null);
    api
      .resources()
      .then(setItems)
      .catch((e: ApiError) => {
        if (!handleAuthFail(e)) setListError(e);
      });
  }, [handleAuthFail]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (loading) return <p className="muted">Загрузка…</p>;
  if (!user) return <Navigate to="/login" replace />;

  async function open(item: ResourceItem) {
    setOpeningId(item.id);
    const n = counter + 1;
    setCounter(n);
    const base = { n, id: item.id, title: item.title, classification: item.classification };
    try {
      const res = await api.resource(item.id);
      setAttempts((a) => [{ ...base, granted: true, status: 200, content: res.content }, ...a].slice(0, 8));
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError(0, "Неизвестная ошибка");
      if (handleAuthFail(e)) return;
      setAttempts((a) => [{ ...base, granted: false, status: e.status, message: e.message }, ...a].slice(0, 8));
    } finally {
      setOpeningId(null);
    }
  }

  const last = attempts[0];

  return (
    <div className="stack">
      <section className="card">
        <h1>Ресурсы и допуск</h1>
        <p className="lead">
          Ваш допуск — <LevelBadge level={user.clearance} /> {levelLabel(user.clearance)}. Правило «не читать вверх»:
          ресурс открывается, только если допуск <strong>не ниже</strong> его уровня секретности.
        </p>
        <LevelLadder clearance={user.clearance} />
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Список ресурсов</h2>
            <button className="btn btn-ghost" onClick={load}>Обновить</button>
          </div>
          <ErrorBanner error={listError} />
          {!items && !listError && <p className="muted">Загрузка…</p>}
          {items && items.length === 0 && <p className="muted">Ресурсов пока нет.</p>}
          {items && items.length > 0 && (
            <ul className="res-list">
              {items.map((r) => (
                <li key={r.id} className={`res ${r.accessible ? "res-open" : "res-locked"}`}>
                  <div className="res-main">
                    <span className="res-title">{r.title}</span>
                    <span className="res-meta">
                      <LevelBadge level={r.classification} />
                      <span className={r.accessible ? "state-ok" : "state-no"}>
                        {r.accessible ? "доступен" : "недостаточно допуска"}
                      </span>
                    </span>
                  </div>
                  <button className="btn" disabled={openingId === r.id} onClick={() => open(r)}>
                    {openingId === r.id ? "…" : "Открыть"}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">
            Кнопка доступна для всех ресурсов намеренно: так видно, что запрет выдаёт сервер (403), а не интерфейс.
          </p>
        </section>

        <section className="card" aria-live="polite">
          <h2>Результат проверки</h2>
          {!last && <p className="muted">Нажмите «Открыть» у любого ресурса.</p>}
          {last && last.granted && (
            <div className="alert alert-ok">
              <strong>Доступ разрешён · {last.status}</strong>
              <p>
                «{last.title}» (<code>{last.classification}</code>) — допуск <code>{user.clearance}</code> не ниже уровня ресурса.
              </p>
              <pre className="content">{last.content}</pre>
            </div>
          )}
          {last && !last.granted && last.status === 403 && (
            <div className="alert alert-error" role="alert">
              <strong>Доступ запрещён · 403</strong>
              <p>{last.message}</p>
              <p className="cmp">
                Допуск <code>{user.clearance}</code> ниже уровня <code>{last.classification}</code> ресурса «{last.title}».
              </p>
            </div>
          )}
          {last && !last.granted && last.status !== 403 && (
            <ErrorBanner error={new ApiError(last.status, last.message ?? "Ошибка")} />
          )}

          {attempts.length > 1 && (
            <>
              <h3>Журнал проверок</h3>
              <ul className="log">
                {attempts.map((a) => (
                  <li key={a.n}>
                    <span className={a.granted ? "state-ok" : "state-no"}>{a.status}</span>
                    {a.title} <LevelBadge level={a.classification} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
