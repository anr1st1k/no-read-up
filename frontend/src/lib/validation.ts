// Подсказки для формы регистрации. Правила повторяют API.md, но окончательное
// решение всегда принимает сервер: отправку формы эти проверки не блокируют.

export const LOGIN_RE = /^[A-Za-z0-9._-]{3,32}$/;

export interface Rule {
  id: string;
  text: string;
  ok: boolean;
}

export function loginRules(login: string): Rule[] {
  return [
    {
      id: "login-length",
      text: "От 3 до 32 символов",
      ok: login.length >= 3 && login.length <= 32,
    },
    {
      id: "login-chars",
      text: "Только латинские буквы, цифры, точка, _ и -",
      ok: login.length > 0 && /^[A-Za-z0-9._-]+$/.test(login),
    },
  ];
}

export function passwordRules(password: string): Rule[] {
  return [
    {
      id: "pwd-length",
      text: "От 8 до 128 символов",
      ok: password.length >= 8 && password.length <= 128,
    },
    { id: "pwd-upper", text: "Заглавная латинская буква", ok: /[A-Z]/.test(password) },
    { id: "pwd-lower", text: "Строчная латинская буква", ok: /[a-z]/.test(password) },
    { id: "pwd-digit", text: "Цифра", ok: /[0-9]/.test(password) },
    { id: "pwd-special", text: "Спецсимвол (например ! ? # $ %)", ok: /[^A-Za-z0-9]/.test(password) },
  ];
}

export const allOk = (rules: Rule[]): boolean => rules.every((r) => r.ok);
