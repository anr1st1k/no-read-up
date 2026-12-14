import { describe, expect, it } from "vitest";
import { allOk, loginRules, passwordRules } from "./validation";

describe("loginRules", () => {
  it("принимает корректный логин", () => {
    expect(allOk(loginRules("student.demo-1_x"))).toBe(true);
  });
  it("отклоняет слишком короткий логин", () => {
    expect(allOk(loginRules("ab"))).toBe(false);
  });
  it("отклоняет кириллицу и пробелы", () => {
    expect(allOk(loginRules("студент"))).toBe(false);
    expect(allOk(loginRules("a b c"))).toBe(false);
  });
  it("отклоняет логин длиннее 32 символов", () => {
    expect(allOk(loginRules("a".repeat(33)))).toBe(false);
  });
});

describe("passwordRules", () => {
  it("принимает сильный пароль", () => {
    expect(allOk(passwordRules("Str0ng!Pass"))).toBe(true);
  });
  it("помечает недостающие требования", () => {
    const failed = passwordRules("password").filter((r) => !r.ok).map((r) => r.id);
    expect(failed).toEqual(["pwd-upper", "pwd-digit", "pwd-special"]);
  });
  it("отклоняет пароль короче 8 символов", () => {
    expect(allOk(passwordRules("Aa1!"))).toBe(false);
  });
});
