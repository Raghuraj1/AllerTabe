import { Link } from "react-router-dom";
import { Check, Heart, Info, Languages, Lock, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { AllergenEditor } from "../components/AllergenEditor";
import { PRIVACY_MODES } from "../components/Onboarding";
import { CARD_LANGUAGES, SEVERITIES, formatAllergenList } from "../domain/allergens";
import type { PrivacyMode } from "../domain/types";
import { initials } from "../lib/format";
import { useApp } from "../state/AppProvider";

const PRIVACY_ICONS = {
  balanced: ShieldCheck,
  strict: Lock,
  cloud: Sparkles
} as const;

export function ProfilePage() {
  const { profile, updateProfile, analyses, saved, authReady, anonymous, device } = useApp();

  const toggleLanguage = (code: string) => {
    const has = profile.cardLanguages.includes(code);
    if (has && profile.cardLanguages.length === 1) return;
    updateProfile({
      cardLanguages: has
        ? profile.cardLanguages.filter((item) => item !== code)
        : [...profile.cardLanguages, code]
    });
  };

  const worstSeverity = SEVERITIES.find((severity) =>
    profile.allergens.some((allergen) => allergen.severity === severity.id)
  );

  return (
    <div className="stack" style={{ gap: 20 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">Your table</div>
          <h1>Your allergy profile.</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            Used in every menu reading. Stored on this device, and never included in a cloud request.
          </p>
        </div>
        <span className="chip chip-forest">
          <Check />
          Saved automatically
        </span>
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          <section className="card card-pad">
            <div className="row" style={{ gap: 14, marginBottom: 16 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 16,
                  display: "grid",
                  placeItems: "center",
                  background: "var(--forest-800)",
                  color: "var(--cream)",
                  fontFamily: "var(--font-serif)",
                  fontSize: "1.12rem",
                  fontWeight: 600,
                  flexShrink: 0
                }}
              >
                {initials(profile.displayName || "AllerTable")}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="field">
                  <label htmlFor="display-name">Name on your card (optional)</label>
                  <input
                    id="display-name"
                    className="input"
                    placeholder="e.g. Priya"
                    value={profile.displayName}
                    onChange={(event) => updateProfile({ displayName: event.target.value })}
                  />
                </div>
              </div>
            </div>

            <dl className="kv">
              <dt>Allergens</dt>
              <dd>{profile.allergens.length}</dd>
              <dt>Highest severity</dt>
              <dd>{worstSeverity?.label ?? "—"}</dd>
              <dt>Menus read</dt>
              <dd>{analyses.length}</dd>
              <dt>Dishes saved</dt>
              <dd>{saved.length}</dd>
              <dt>Sync</dt>
              <dd>{!authReady ? "Starting…" : anonymous ? "This device only" : "Signed in"}</dd>
            </dl>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Allergens</div>
                <div className="card-note">
                  {profile.allergens.length
                    ? formatAllergenList(profile.allergens.map((allergen) => allergen.id))
                    : "Nothing selected yet"}
                </div>
              </div>
              <span className="chip chip-quiet">
                <UserRound />
                14 declarable
              </span>
            </div>
            <AllergenEditor
              value={profile.allergens}
              onChange={(allergens) => updateProfile({ allergens })}
            />
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>
              Also avoid
            </div>
            <div className="field">
              <label htmlFor="other-avoid">Anything else the kitchen should know</label>
              <input
                id="other-avoid"
                className="input"
                placeholder="e.g. raw garlic, coriander, food colouring"
                value={profile.otherAvoid}
                onChange={(event) => updateProfile({ otherAvoid: event.target.value })}
              />
              <span className="hint">
                Free text. Included in prompts and on your waiter card, but not in the rule engine.
              </span>
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 4 }}>
              Emergency contact
            </div>
            <p className="tiny muted" style={{ marginBottom: 12 }}>
              <Lock size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              Stored only on this device. Never sent to a model or displayed on a shared card.
            </p>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="contact-name">Name</label>
                <input
                  id="contact-name"
                  className="input"
                  placeholder="e.g. Anil"
                  value={profile.emergencyContact.name}
                  onChange={(event) =>
                    updateProfile({
                      emergencyContact: { ...profile.emergencyContact, name: event.target.value }
                    })
                  }
                />
              </div>
              <div className="field">
                <label htmlFor="contact-phone">Phone</label>
                <input
                  id="contact-phone"
                  className="input"
                  inputMode="tel"
                  pattern="[+0-9\s\-()]{7,}"
                  placeholder="+44 …"
                  value={profile.emergencyContact.phone}
                  onChange={(event) =>
                    updateProfile({
                      emergencyContact: { ...profile.emergencyContact, phone: event.target.value }
                    })
                  }
                />
              </div>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 4 }}>
              Privacy mode
            </div>
            <p className="tiny muted" style={{ marginBottom: 12 }}>
              One choice, applied to every request. You can change it per trip.
            </p>
            <div className="stack-sm">
              {PRIVACY_MODES.map((mode) => {
                const Icon = PRIVACY_ICONS[mode.id as PrivacyMode];
                const active = profile.privacyMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    className="allergen"
                    aria-pressed={active}
                    onClick={() => updateProfile({ privacyMode: mode.id })}
                  >
                    <span className="allergen-label" style={{ justifyContent: "space-between" }}>
                      <span className="row" style={{ gap: 7 }}>
                        <Icon size={15} />
                        {mode.title}
                      </span>
                      {active ? <Check size={15} /> : null}
                    </span>
                    <span className="allergen-sub">{mode.body}</span>
                  </button>
                );
              })}
            </div>
            <div className="banner banner-info" style={{ marginTop: 12 }}>
              <Info />
              <span>
                {device === "available"
                  ? "Gemini Nano is ready here, so balanced mode keeps short menus fully local."
                  : "No on-device model detected. Balanced mode will use the cloud for menus until one is available."}
              </span>
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Card languages</div>
                <div className="card-note">Your first choice is the default waiter card.</div>
              </div>
              <Languages size={17} style={{ color: "var(--ink-3)" }} />
            </div>
            <div className="pill-group">
              {CARD_LANGUAGES.map((language) => {
                const active = profile.cardLanguages.includes(language.code);
                return (
                  <button
                    key={language.code}
                    type="button"
                    className={`chip chip-tap ${active ? "is-on" : ""}`}
                    aria-pressed={active}
                    onClick={() => toggleLanguage(language.code)}
                  >
                    {active ? <Check /> : null}
                    {language.label}
                  </button>
                );
              })}
            </div>
            <p className="tiny muted" style={{ marginTop: 10 }}>
              Keep at least one. The card is written in the first selected language.
            </p>
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 8 }}>
              Good to know
            </div>
            <div className="stack-sm">
              <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                <Heart size={15} style={{ color: "var(--avoid)", marginTop: 3, flexShrink: 0 }} />
                <span className="small">
                  Severity changes how hard the rules push: “carry epinephrine” turns any match into
                  an avoid.
                </span>
              </div>
              <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                <ShieldCheck size={15} style={{ color: "var(--forest-600)", marginTop: 3, flexShrink: 0 }} />
                <span className="small">
                  This is not a medical record. Keep your own written action plan and medication.
                </span>
              </div>
            </div>
            <Link className="btn btn-outline btn-sm" to="/settings" style={{ marginTop: 12 }}>
              Account, data and devices
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
