import { LEVELS, levelLabel, levelIndex } from "../lib/levels";

// Шкала уровней: показывает, какие уровни доступны для чтения пользователю.
export default function LevelLadder({ clearance }: { clearance: string }) {
  const idx = levelIndex(clearance);
  return (
    <ol className="ladder" aria-label="Шкала уровней секретности">
      {LEVELS.map((lvl, i) => {
        const state = i === idx ? "current" : i < idx ? "open" : "closed";
        return (
          <li key={lvl} className={`ladder-step ladder-${state}`}>
            <span className="ladder-code">{lvl}</span>
            <span className="ladder-name">{levelLabel(lvl)}</span>
            <span className="ladder-note">
              {state === "current" ? "ваш допуск" : state === "open" ? "можно читать" : "выше допуска"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
