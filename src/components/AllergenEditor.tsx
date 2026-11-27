import { ALLERGENS, SEVERITIES } from "../domain/allergens";
import type { AllergenId, Severity, UserAllergen } from "../domain/types";
import { X } from "lucide-react";

interface Props {
  value: UserAllergen[];
  onChange: (next: UserAllergen[]) => void;
  maxHeight?: boolean;
}

export function AllergenEditor({ value, onChange }: Props) {
  const selected = new Map(value.map((allergen) => [allergen.id, allergen]));

  const toggle = (id: AllergenId) => {
    if (selected.has(id)) {
      onChange(value.filter((allergen) => allergen.id !== id));
      return;
    }
    onChange([...value, { id, severity: "avoidance" }]);
  };

  const setSeverity = (id: AllergenId, severity: Severity) => {
    onChange(value.map((allergen) => (allergen.id === id ? { ...allergen, severity } : allergen)));
  };

  const ordered = ALLERGENS.filter((allergen) => selected.has(allergen.id));

  return (
    <div>
      <div className="allergen-grid compact">
        {ALLERGENS.map((allergen) => (
          <button
            key={allergen.id}
            type="button"
            className="allergen allergen-compact"
            aria-pressed={selected.has(allergen.id)}
            onClick={() => toggle(allergen.id)}
          >
            <span className="allergen-label">
              <span aria-hidden="true">{allergen.emoji}</span>
              {allergen.label}
            </span>
            <span className="allergen-sub">
              {allergen.examples.split(",").slice(0, 3).join(" · ")}
            </span>
          </button>
        ))}
      </div>

      {ordered.length > 0 ? (
        <div className="stack-sm" style={{ marginTop: 18 }}>
          {ordered.map((allergen) => {
            const entry = selected.get(allergen.id)!;
            return (
              <div key={allergen.id} className="severity-row">
                <div>
                  <div className="card-title">
                    <span aria-hidden="true">{allergen.emoji}</span> {allergen.label}
                  </div>
                  <div className="tiny muted">
                    {SEVERITIES.find((severity) => severity.id === entry.severity)?.help}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <select
                    className="select"
                    style={{ width: "auto", minWidth: 168 }}
                    value={entry.severity}
                    aria-label={`Severity for ${allergen.label}`}
                    onChange={(event) => setSeverity(allergen.id, event.target.value as Severity)}
                  >
                    {SEVERITIES.map((severity) => (
                      <option key={severity.id} value={severity.id}>
                        {severity.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove ${allergen.label}`}
                    onClick={() => toggle(allergen.id)}
                  >
                    <X />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="hint" style={{ marginTop: 12 }}>
          Select everything you must avoid. Nothing is sent anywhere until you scan a menu.
        </p>
      )}
    </div>
  );
}
