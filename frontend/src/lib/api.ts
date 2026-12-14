// Тонкая обёртка над fetch. Все запросы идут на /api (nginx или Vite проксируют на backend).

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number; // 0 — сервер не ответил
  fieldErrors: FieldError[];
  constructor(status: number, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export interface User {
  id: number;
  login: string;
  clearance: string;
  created_at: string;
}

export interface ResourceItem {
  id: number;
  title: string;
  classification: string;
  accessible: boolean;
}

export interface ResourceDetail {
  id: number;
  title: string;
  classification: string;
  content: string;
}

const TOKEN_KEY = "nru_token";

export const tokenStore = {
  get(): string | null {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* хранилище недоступно — сессия живёт до перезагрузки */
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// Приводим ответ 422 к списку ошибок по полям. Поддерживаются два формата:
// {"detail": "...", "errors": [{"field","message"}]} из API.md и стандартный FastAPI.
function parseFieldErrors(body: any): FieldError[] {
  if (Array.isArray(body?.errors)) {
    return body.errors
      .filter((e: any) => e && typeof e.message === "string")
      .map((e: any) => ({ field: String(e.field ?? ""), message: e.message }));
  }
  if (Array.isArray(body?.detail)) {
    return body.detail.map((e: any) => ({
      field: Array.isArray(e?.loc) ? String(e.loc[e.loc.length - 1]) : "",
      message: String(e?.msg ?? "Некорректное значение"),
    }));
  }
  return [];
}

const FALLBACK: Record<number, string> = {
  401: "Нужно войти в систему",
  403: "Доступ запрещён",
  404: "Не найдено",
  409: "Такая запись уже существует",
  422: "Ошибка валидации",
  500: "Внутренняя ошибка сервера",
};

async function request<T>(path: string, init: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.body) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "Сервер недоступен. Проверьте, что backend запущен, и повторите попытку.");
  }

  let body: any = null;
  try {
    body = await response.json();
  } catch {
    /* тело не JSON */
  }

  if (!response.ok) {
    const detail = typeof body?.detail === "string" ? body.detail : undefined;
    const message = detail ?? FALLBACK[response.status] ?? `Ошибка сервера (${response.status})`;
    throw new ApiError(response.status, message, response.status === 422 ? parseFieldErrors(body) : []);
  }
  return body as T;
}

const json = (data: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(data) });

export const api = {
  register: (login: string, password: string) =>
    request<{ message: string }>("/register", json({ login, password })),
  login: (login: string, password: string) =>
    request<{ access_token: string; token_type: string }>("/login", json({ login, password })),
  me: () => request<User>("/me", {}, true),
  resources: () => request<ResourceItem[]>("/resources", {}, true),
  resource: (id: number) => request<ResourceDetail>(`/resources/${id}`, {}, true),
};
