import { useState } from "react";
import {
  Bookmark,
  ChevronDown,
  CircleHelp,
  Send,
  Sparkles,
  TriangleAlert
} from "lucide-react";
import { RiskBadge, ConfidenceMeter } from "./badges";
import { SourceChip } from "./Layout";
import { ALLERGEN_BY_ID } from "../domain/allergens";
import { riskExplanation } from "../domain/riskEngine";
import { runDishQuestion } from "../lib/analysis";
import { useApp } from "../state/AppProvider";
import type { DishAnalysis, InferenceSource } from "../domain/types";

interface Props {
  dish: DishAnalysis;
  cuisineLabel: string;
  defaultOpen?: boolean;
}

const SOURCE_LABEL: Record<string, string> = {
  name: "dish name",
  description: "menu text",
  ingredient: "ingredient",
  cuisine: "recipe prior",
  ai: "model"
};

export function DishCard({ dish, cuisineLabel, defaultOpen = false }: Props) {
  const { profile, device, online, config, saved, toggleSaved, notify } = useApp();
  const [open, setOpen] = useState(defaultOpen);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ text: string; source: InferenceSource } | null>(null);
  const [asking, setAsking] = useState(false);

  const isSaved = saved.some((item) => item.id === dish.id);
  const allergenNames = [...new Set(dish.matched.map((match) => match.allergen))];

  const ask = async () => {
    const text = question.trim();
    if (!text || asking) return;
    setAsking(true);
    try {
      const result = await runDishQuestion({
        dishName: dish.name,
        dishDescription: dish.description,
        question: text,
        cuisineLabel,
        profile,
        device,
        online,
        config
      });
      setAnswer({ text: result.data, source: result.source });
      if (result.warnings.length) notify(result.warnings[0], "warning");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not answer that question.", "error");
    } finally {
      setAsking(false);
    }
  };

  const save = async () => {
    await toggleSaved({
      id: dish.id,
      name: dish.name,
      cuisine: cuisineLabel,
      risk: dish.risk,
      notes: dish.description,
      createdAt: Date.now()
    });
  };

  return (
    <article className="dish" data-open={open} data-risk={dish.risk}>
      <button
        type="button"
        className="dish-summary"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="risk-rail" aria-hidden="true" />
        <span className="dish-main">
          <span className="dish-name">
            {dish.name}
            {dish.section ? <span className="chip chip-quiet">{dish.section}</span> : null}
          </span>
          <span className="dish-desc">{dish.description || "No description on the menu."}</span>
          <span className="wrap-row" style={{ marginTop: 9 }}>
            <RiskBadge risk={dish.risk} />
            {dish.matched.length > 0 ? (
              <span className="chip chip-quiet">
                {dish.matched.length} {dish.matched.length === 1 ? "match" : "matches"}
              </span>
            ) : null}
            {dish.hiddenRisks.length > 0 ? (
              <span className="chip chip-saffron">{dish.hiddenRisks.length} hidden risk</span>
            ) : null}
          </span>
        </span>
        <ChevronDown
          width={18}
          height={18}
          style={{
            flexShrink: 0,
            marginTop: 2,
            color: "var(--ink-4)",
            transform: open ? "rotate(180deg)" : undefined,
            transition: "transform 160ms ease"
          }}
        />
      </button>

      {open ? (
        <div className="dish-body">
          <p className="small" style={{ color: "var(--ink-2)", marginBottom: 14 }}>
            {riskExplanation(dish.risk)}
          </p>

          {dish.matched.length > 0 ? (
            <div style={{ marginBottom: 14 }}>
              <div className="label" style={{ marginBottom: 7 }}>
                Why it is flagged
              </div>
              <div className="match-list">
                {dish.matched.map((match, index) => (
                  <span
                    key={`${match.allergen}-${match.term}-${index}`}
                    className={`chip ${match.source === "cuisine" ? "chip-saffron" : match.source === "ai" ? "chip-forest" : "chip-quiet"}`}
                  >
                    <span aria-hidden="true">{ALLERGEN_BY_ID[match.allergen]?.emoji}</span>
                    <strong style={{ fontWeight: 600 }}>{match.term}</strong>
                    <span style={{ opacity: 0.72 }}>· {SOURCE_LABEL[match.source] ?? match.source}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {dish.hiddenRisks.length > 0 ? (
            <div style={{ marginBottom: 14 }}>
              <div className="label" style={{ marginBottom: 7 }}>
                Often missed
              </div>
              <div className="stack-sm">
                {dish.hiddenRisks.map((risk) => (
                  <div key={risk} className="note-block" style={{ display: "flex", gap: 8 }}>
                    <TriangleAlert
                      size={15}
                      style={{ flexShrink: 0, marginTop: 2, color: "var(--saffron-600)" }}
                    />
                    <span>{risk}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {dish.questions.length > 0 ? (
            <div style={{ marginBottom: 14 }}>
              <div className="label" style={{ marginBottom: 5 }}>
                Ask the kitchen
              </div>
              <div>
                {dish.questions.map((item) => (
                  <div key={item} className="question">
                    <CircleHelp />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {dish.aiNote ? (
            <div className="note-block" style={{ marginBottom: 14, display: "flex", gap: 8 }}>
              <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2, color: "var(--forest-600)" }} />
              <span>{dish.aiNote}</span>
            </div>
          ) : null}

          <div className="row-between" style={{ marginBottom: 12 }}>
            <ConfidenceMeter value={dish.confidence} />
            <span className="tiny muted">
              Allergens in play: {allergenNames.map((id) => ALLERGEN_BY_ID[id]?.short ?? id).join(", ") || "none"}
            </span>
          </div>

          <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
            <input
              className="input"
              placeholder="Ask about this dish — sauces, fryer, substitutions…"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void ask();
                }
              }}
              aria-label={`Ask a question about ${dish.name}`}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void ask()}
              disabled={asking || !question.trim()}
              aria-label="Ask"
            >
              {asking ? <span className="spinner" /> : <Send />}
            </button>
          </div>

          {answer ? (
            <div className="note-block" style={{ marginTop: 10 }}>
              <div className="row" style={{ marginBottom: 6, gap: 6 }}>
                <SourceChip source={answer.source} suffix="answer" />
              </div>
              <p style={{ whiteSpace: "pre-wrap" }}>{answer.text}</p>
            </div>
          ) : null}

          <div className="row-between" style={{ marginTop: 14 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void save()}>
              <Bookmark fill={isSaved ? "currentColor" : "none"} />
              {isSaved ? "Saved" : "Save this dish"}
            </button>
            <span className="tiny muted">Risk score {dish.riskScore}/100</span>
          </div>
        </div>
      ) : null}
    </article>
  );
}
