import { isLevel, levelLabel } from "../lib/levels";

export default function LevelBadge({ level }: { level: string }) {
  const cls = isLevel(level) ? level : "unknown";
  return (
    <span className={`badge badge-${cls}`} title={levelLabel(level)}>
      {level}
    </span>
  );
}
