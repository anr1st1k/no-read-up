// Уровни допуска и секретности по возрастанию (совпадает с backend/app/access.py).
export const LEVELS = ["public", "internal", "confidential", "secret"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABELS: Record<Level, string> = {
  public: "Открытый",
  internal: "Внутренний",
  confidential: "Конфиденциальный",
  secret: "Секретный",
};

export function isLevel(value: string): value is Level {
  return (LEVELS as readonly string[]).includes(value);
}

export function levelLabel(value: string): string {
  return isLevel(value) ? LEVEL_LABELS[value] : value;
}

export function levelIndex(value: string): number {
  return (LEVELS as readonly string[]).indexOf(value);
}
