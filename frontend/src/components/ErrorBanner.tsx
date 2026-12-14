import type { ApiError } from "../lib/api";

const TITLES: Record<number, string> = {
  0: "Нет связи с сервером",
  401: "Требуется вход",
  403: "Доступ запрещён",
  404: "Не найдено",
  409: "Конфликт данных",
  422: "Данные не прошли проверку",
};

export default function ErrorBanner({ error }: { error: ApiError | null }) {
  if (!error) return null;
  const title = TITLES[error.status] ?? "Ошибка";
  const generalOnly = error.fieldErrors.length === 0;
  return (
    <div className="alert alert-error" role="alert">
      <strong>
        {title}
        {error.status > 0 && <span className="alert-code"> · {error.status}</span>}
      </strong>
      {/* для 422 общий текст дублирует список, поэтому показываем его только без списка */}
      {(generalOnly || error.status !== 422) && <p>{error.message}</p>}
      {!generalOnly && (
        <ul>
          {error.fieldErrors.map((e, i) => (
            <li key={i}>
              {e.field && <code>{e.field}</code>} {e.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
