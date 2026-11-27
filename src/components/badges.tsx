import {
  CircleCheck,
  CircleHelp,
  ShieldX,
  TriangleAlert
} from "lucide-react";
import type { RiskLevel, RiskSummary } from "../domain/types";
import { riskLabel } from "../domain/riskEngine";

const ICONS = {
  avoid: ShieldX,
  high: TriangleAlert,
  caution: CircleHelp,
  low: CircleCheck,
  unknown: CircleHelp
} as const;

export function RiskBadge({
  risk,
  label,
  className
}: {
  risk: RiskLevel;
  label?: string;
  className?: string;
}) {
  const Icon = ICONS[risk];
  return (
    <span className={`risk-badge ${className ?? ""}`} data-risk={risk}>
      <Icon />
      {label ?? riskLabel(risk)}
    </span>
  );
}

const SEGMENTS: Array<{ key: keyof RiskSummary; color: string; label: string }> = [
  { key: "avoid", color: "#a91d12", label: "avoid" },
  { key: "high", color: "#b04a0c", label: "high risk" },
  { key: "caution", color: "#c99a2e", label: "ask first" },
  { key: "unknown", color: "#98a49d", label: "unclear" },
  { key: "low", color: "#12693a", label: "no flag" }
];

export function CountsBar({ summary }: { summary: RiskSummary }) {
  const total = SEGMENTS.reduce((sum, segment) => sum + summary[segment.key], 0);
  if (total === 0) {
    return <div className="counts-bar" aria-hidden="true" />;
  }
  return (
    <div
      className="counts-bar"
      role="img"
      aria-label={SEGMENTS.filter((s) => summary[s.key] > 0)
        .map((s) => `${summary[s.key]} ${s.label}`)
        .join(", ")}
    >
      {SEGMENTS.map((segment) =>
        summary[segment.key] > 0 ? (
          <span
            key={segment.key}
            style={{
              width: `${(summary[segment.key] / total) * 100}%`,
              background: segment.color
            }}
          />
        ) : null
      )}
    </div>
  );
}

export function RiskCounts({ summary }: { summary: RiskSummary }) {
  return (
    <div className="wrap-row">
      {SEGMENTS.filter((segment) => summary[segment.key] > 0).map((segment) => (
        <span key={segment.key} className="row" style={{ gap: 6, fontSize: "0.78rem" }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: segment.color,
              display: "inline-block"
            }}
          />
          <span className="muted">
            {summary[segment.key]} {segment.label}
          </span>
        </span>
      ))}
    </div>
  );
}

export function ConfidenceMeter({ value }: { value: number }) {
  return (
    <span className="row" style={{ gap: 7 }} title="How much of the dish the source described">
      <span className="meter">
        <span style={{ width: `${Math.round(value * 100)}%` }} />
      </span>
      <span className="tiny muted">{Math.round(value * 100)}% detail</span>
    </span>
  );
}
