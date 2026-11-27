import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  Languages,
  ScanLine,
  Sparkles,
  Trash2,
  TriangleAlert
} from "lucide-react";
import { CountsBar, RiskBadge } from "../components/badges";
import { DishCard } from "../components/DishCard";
import { SourceChip } from "../components/Layout";
import { PrivacyPanel } from "../components/PrivacyPanel";
import { ALLERGEN_BY_ID } from "../domain/allergens";
import { headline } from "../domain/riskEngine";
import { modeLabel, sourceLabel } from "../core/router";
import { plural, relativeTime } from "../lib/format";
import { useApp } from "../state/AppProvider";
import type { RiskLevel } from "../domain/types";

type Filter = "all" | "danger" | "check" | "clear";

const FILTERS: Array<{ id: Filter; label: string; match: (risk: RiskLevel) => boolean }> = [
  { id: "all", label: "All dishes", match: () => true },
  { id: "danger", label: "Avoid", match: (risk) => risk === "avoid" || risk === "high" },
  { id: "check", label: "Ask first", match: (risk) => risk === "caution" || risk === "unknown" },
  { id: "clear", label: "No flag", match: (risk) => risk === "low" }
];

export function ResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { analyses, removeAnalysis, profile, notify } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const analysis = analyses.find((item) => item.id === id);

  if (!analysis) {
    return (
      <div className="card card-pad" style={{ maxWidth: 520, margin: "10vh auto", textAlign: "center" }}>
        <ScanLine size={28} style={{ color: "var(--ink-4)" }} />
        <h1 style={{ fontSize: "1.6rem", margin: "10px 0 8px" }}>That reading is not here</h1>
        <p className="small muted" style={{ marginBottom: 16 }}>
          Analyses stay in your browser or account. It may have been removed on another device.
        </p>
        <Link className="btn btn-primary" to="/scan">
          Read a menu
        </Link>
      </div>
    );
  }

  const current = FILTERS.find((item) => item.id === filter) ?? FILTERS[0];
  const dishes = analysis.dishes.filter((dish) => current.match(dish.risk));
  const firstDanger = analysis.dishes.findIndex((dish) => dish.risk === "avoid" || dish.risk === "high");
  const topDishId = firstDanger >= 0 ? analysis.dishes[firstDanger].id : undefined;

  const deleteReading = async () => {
    await removeAnalysis(analysis.id);
    navigate("/");
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row-between no-print">
        <Link className="btn btn-ghost btn-sm" to="/scan" style={{ paddingLeft: 8 }}>
          <ArrowLeft />
          Read another
        </Link>
        <div className="row" style={{ gap: 6 }}>
          <Link className="btn btn-outline btn-sm" to="/card">
            <Languages />
            Waiter card
          </Link>
          <button
            type="button"
            className="icon-btn"
            aria-label="Delete this reading"
            onClick={() => void deleteReading()}
          >
            <Trash2 />
          </button>
        </div>
      </div>

      <header>
        <div className="eyebrow">{analysis.cuisine} · {analysis.menuLanguage}</div>
        <h1 style={{ fontSize: "clamp(1.8rem, 4.4vw, 2.6rem)" }}>{analysis.title}</h1>
        <div className="wrap-row" style={{ marginTop: 10 }}>
          <SourceChip source={analysis.source} suffix={analysis.model} />
          <span className="chip chip-quiet">
            <Clock />
            {analysis.latencyMs.toLocaleString()} ms
          </span>
          <span className="chip chip-quiet">{modeLabel(analysis.mode)}</span>
          <span className="chip chip-quiet">{relativeTime(analysis.createdAt)}</span>
        </div>
      </header>

      {analysis.warnings.length > 0 ? (
        <div className="stack-sm">
          {analysis.warnings.map((warning) => (
            <div key={warning} className="banner banner-warn">
              <TriangleAlert />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      ) : null}

      <section className="card card-pad">
        <div className="row-between" style={{ alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
          <div style={{ minWidth: 220 }}>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Result
            </div>
            <h2 style={{ fontSize: "1.75rem" }}>{headline(analysis.summary, analysis.dishes.length)}</h2>
            <p className="small muted" style={{ marginTop: 6 }}>
              Checked against {analysis.dishes.length} {plural(analysis.dishes.length, "dish", "dishes")} for{" "}
              {profile.allergens.map((allergen) => ALLERGEN_BY_ID[allergen.id]?.short).join(", ") ||
                "no selected allergens"}
              .
            </p>
          </div>
          <div style={{ minWidth: 220, flex: 1 }}>
            <CountsBar summary={analysis.summary} />
            <div className="wrap-row" style={{ marginTop: 10, gap: 7 }}>
              <span className="chip" style={{ background: "var(--avoid-bg)", color: "var(--avoid)", borderColor: "transparent" }}>
                {analysis.summary.avoid} avoid
              </span>
              <span className="chip" style={{ background: "var(--high-bg)", color: "var(--high)", borderColor: "transparent" }}>
                {analysis.summary.high} high
              </span>
              <span className="chip" style={{ background: "var(--caution-bg)", color: "var(--caution)", borderColor: "transparent" }}>
                {analysis.summary.caution} ask
              </span>
              <span className="chip" style={{ background: "var(--low-bg)", color: "var(--low)", borderColor: "transparent" }}>
                {analysis.summary.low} clear
              </span>
              {analysis.summary.unknown > 0 ? (
                <span className="chip chip-quiet">{analysis.summary.unknown} unclear</span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
        <div className="segmented" role="tablist" aria-label="Filter dishes">
          {FILTERS.map((item) => {
            const count = analysis.dishes.filter((dish) => item.match(dish.risk)).length;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                <span style={{ opacity: 0.55, marginLeft: 5 }}>{count}</span>
              </button>
            );
          })}
        </div>
        <span className="tiny muted">Tap any dish for evidence and questions</span>
      </div>

      <div className="stack-sm">
        {dishes.length === 0 ? (
          <div className="card card-pad">
            <div className="empty">
              <ScanLine />
              <h3>Nothing in this bucket</h3>
              <p className="small">Try another filter, or read a different menu.</p>
            </div>
          </div>
        ) : (
          dishes.map((dish) => (
            <DishCard
              key={dish.id}
              dish={dish}
              cuisineLabel={analysis.cuisine}
              defaultOpen={dish.id === topDishId}
            />
          ))
        )}
      </div>

      <section className="card card-pad">
        <div className="card-head">
          <div>
            <div className="card-title">Privacy receipt</div>
            <div className="card-note">
              {sourceLabel(analysis.source)} · {analysis.privacyReceipt.charsSent.toLocaleString()} characters sent
            </div>
          </div>
        </div>
        <PrivacyPanel
          receipt={analysis.privacyReceipt}
          source={analysis.source}
          routeReason={analysis.routeReason}
        />
      </section>

      <div className="safety">
        <Sparkles />
        <span>
          {analysis.summary.avoid + analysis.summary.high > 0
            ? "A risk flag is a reason to ask, not proof of contamination. Confirm every ingredient and the fryer, board and utensils with the kitchen."
            : "No flag is not a guarantee. Menus leave things out, and kitchens change between services. Still confirm with a person."}
        </span>
      </div>

      <div className="row no-print" style={{ justifyContent: "center", gap: 8, marginTop: 4 }}>
        <Link className="btn btn-primary" to={`/card?lang=${profile.cardLanguages[0] ?? "es"}`}>
          <Languages />
          Show the kitchen a card
        </Link>
        <Link className="btn btn-outline" to="/scan">
          <ScanLine />
          Scan another menu
        </Link>
      </div>
    </div>
  );
}
