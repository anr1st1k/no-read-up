import type { Rule } from "../lib/validation";

export default function RuleList({ rules, touched }: { rules: Rule[]; touched: boolean }) {
  return (
    <ul className="rules">
      {rules.map((r) => (
        <li key={r.id} className={r.ok ? "rule-ok" : touched ? "rule-bad" : ""}>
          <span aria-hidden="true">{r.ok ? "✓" : touched ? "✗" : "○"}</span> {r.text}
          <span className="sr-only">{r.ok ? " — выполнено" : " — не выполнено"}</span>
        </li>
      ))}
    </ul>
  );
}
