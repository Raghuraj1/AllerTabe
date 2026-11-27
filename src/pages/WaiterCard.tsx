import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  ChevronRight,
  Copy,
  Info,
  Languages,
  Link2,
  Loader,
  Lock,
  Printer,
  RefreshCw,
  Share2,
  Sparkles
} from "lucide-react";
import { SourceChip } from "../components/Layout";
import { CARD_LANGUAGES, LANGUAGE_BY_CODE, allergenLabel } from "../domain/allergens";
import { createSharedCard } from "../data/store";
import { runWaiterCard } from "../lib/analysis";
import { useApp } from "../state/AppProvider";
import type { InferenceSource, WaiterCard as WaiterCardModel } from "../domain/types";

interface GeneratedCard {
  card: WaiterCardModel;
  source: InferenceSource;
  model: string;
  warnings: string[];
  planReason: string;
}

export function WaiterCardPage() {
  const { profile, device, online, config, uid, notify } = useApp();
  const [params] = useSearchParams();
  const initial = params.get("lang") ?? profile.cardLanguages[0] ?? "es";

  const [language, setLanguage] = useState(initial);
  const [generated, setGenerated] = useState<GeneratedCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [showEnglish, setShowEnglish] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [copying, setCopying] = useState(false);
  const latest = useRef(0);

  const meta = LANGUAGE_BY_CODE[language] ?? LANGUAGE_BY_CODE.en;
  const severity = useMemo(() => {
    const rank = { anaphylaxis: 0, moderate: 1, avoidance: 2, preference: 3 } as const;
    return [...profile.allergens].sort((a, b) => rank[a.severity] - rank[b.severity])[0]?.severity ?? "avoidance";
  }, [profile.allergens]);

  useEffect(() => {
    let cancelled = false;
    const ticket = ++latest.current;
    setBusy(true);
    setSharedUrl(null);

    void (async () => {
      try {
        const result = await runWaiterCard({
          language,
          languageLabel: meta.label,
          profile,
          device,
          online,
          config,
          destination: undefined
        });
        if (cancelled || ticket !== latest.current) return;
        setGenerated({
          card: result.data,
          source: result.source,
          model: result.model,
          warnings: result.warnings,
          planReason: result.plan.reason
        });
        if (result.warnings.length) notify(result.warnings[0], "warning");
      } catch (error) {
        if (cancelled || ticket !== latest.current) return;
        notify(error instanceof Error ? error.message : "Could not generate the card. Try again.", "error");
      } finally {
        if (cancelled || ticket !== latest.current) return;
        setBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Regenerate only when the language changes or the user asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, nonce]);

  const card = generated?.card;

  const copyText = async () => {
    if (!card || copying) return;
    setCopying(true);
    try {
      const payload = [
        card.title,
        "",
        ...card.lines,
        "",
        "— AllerTable"
      ].join("\n");
      await navigator.clipboard.writeText(payload);
      notify("Card text copied. Paste it into any message.", "success");
    } catch {
      notify("Copy is blocked in this browser. Select the text instead.", "warning");
    } finally {
      setCopying(false);
    }
  };

  const share = async () => {
    if (!card || sharing) return;
    setSharing(true);
    try {
      if (typeof crypto === "undefined" || !("randomUUID" in crypto)) {
        notify("Cannot create a secure share link in this browser.", "error");
        setSharing(false);
        return;
      }
      const token = crypto.randomUUID().replace(/-/g, "");
      await createSharedCard(
        {
          token,
          language,
          languageLabel: meta.label,
          title: card.title,
          lines: card.lines,
          allergens: profile.allergens.map((allergen) => allergenLabel(allergen.id)),
          createdAt: Date.now(),
          expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30
        },
        uid
      );
      const url = `${window.location.origin}/card/${token}`;
      setSharedUrl(url);
      try {
        await navigator.clipboard.writeText(url);
        notify("Share link copied. It expires in 30 days.", "success");
      } catch {
        notify("Link ready below — copy it from the field.", "info");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not create a link.", "error");
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 22 }}>
      <header className="page-head no-print">
        <div>
          <div className="eyebrow">Waiter card</div>
          <h1>Say it in their language.</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            A short, polite card that names your allergens and asks the kitchen about the sauce, the
            fryer and cross-contact. Print it, or show it on your phone.
          </p>
        </div>
        <span className="chip chip-forest">
          <Lock />
          No profile sent
        </span>
      </header>

      {profile.allergens.length === 0 ? (
        <div className="banner banner-warn no-print">
          <Info />
          <span>Add at least one allergen in your profile before writing a card.</span>
        </div>
      ) : null}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack no-print">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Language</div>
                <div className="card-note">Sixteen languages, checked for politeness.</div>
              </div>
              <Languages size={18} style={{ color: "var(--ink-3)" }} />
            </div>
            <div className="lang-grid">
              {CARD_LANGUAGES.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  className="lang"
                  aria-pressed={language === option.code}
                  disabled={busy}
                  onClick={() => setLanguage(option.code)}
                >
                  <strong>{option.label}</strong>
                  <span>{option.native}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>
              On the card
            </div>
            <div className="stack-sm">
              {profile.allergens.map((allergen) => (
                <div key={allergen.id} className="row-between">
                  <span className="small">{allergenLabel(allergen.id)}</span>
                  <span className="chip chip-quiet">{allergen.severity}</span>
                </div>
              ))}
              {profile.otherAvoid ? (
                <div className="row-between">
                  <span className="small">{profile.otherAvoid}</span>
                  <span className="chip chip-quiet">also avoid</span>
                </div>
              ) : null}
            </div>
            <hr className="divider" />
            <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
              <Sparkles size={15} style={{ marginTop: 3, color: "var(--forest-600)", flexShrink: 0 }} />
              <p className="tiny muted" style={{ lineHeight: 1.55 }}>
                {severity === "anaphylaxis"
                  ? "Your card states that you carry epinephrine and can react to small amounts or cross-contact."
                  : "Your card asks for a complete allergen check and a clean pan, board and utensils."}
              </p>
            </div>
          </section>

          {generated ? (
            <div className="banner banner-info">
              <Loader />
              <span>
                Generated by {generated.source === "ON_DEVICE" ? "the on-device model" : generated.source === "DEMO" ? "the demo engine" : "the cloud model"}. {generated.planReason}
              </span>
            </div>
          ) : null}
        </div>

        <div className="stack">
          <section className="card card-pad" style={{ background: "var(--cream-2)", borderColor: "#e4d8bf" }}>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <span className="chip chip-quiet">{meta.label} · {meta.native}</span>
              {generated ? <SourceChip source={generated.source} suffix={generated.model} /> : null}
            </div>

            {busy || !card ? (
              <div className="card-paper" style={{ minHeight: 320 }}>
                <div className="stack-sm">
                  <div className="skeleton" style={{ height: 18, width: "58%" }} />
                  <div className="skeleton" style={{ height: 12, width: "92%" }} />
                  <div className="skeleton" style={{ height: 12, width: "86%" }} />
                  <div className="skeleton" style={{ height: 12, width: "74%" }} />
                  <div className="skeleton" style={{ height: 12, width: "88%" }} />
                </div>
                <p className="tiny muted" style={{ marginTop: 20 }}>
                  Writing the card in {meta.label}…
                </p>
              </div>
            ) : (
              <div className="card-paper" dir={meta.rtl ? "rtl" : "ltr"}>
                <div className="card-lang">{meta.native} · AllerTable</div>
                <h2>{card.title}</h2>
                {card.lines.map((line, index) => (
                  <p key={`${index}-${line.slice(0, 12)}`}>{line}</p>
                ))}
                <div className="card-english">
                  <div className="card-lang" style={{ marginBottom: 6 }}>
                    English · {severity === "anaphylaxis" ? "severe allergy" : "strict avoidance"}
                  </div>
                  {showEnglish
                    ? card.english.map((line, index) => <p key={`en-${index}`}>{line}</p>)
                    : null}
                  <p style={{ fontStyle: "italic" }}>
                    {profile.allergens.map((allergen) => allergenLabel(allergen.id)).join(" · ")}
                  </p>
                </div>
              </div>
            )}

            {generated?.warnings.length ? (
              <div className="banner banner-warn" style={{ marginTop: 12 }}>
                <Info />
                <span>{generated.warnings[0]}</span>
              </div>
            ) : null}

            <div className="row wrap-row no-print" style={{ marginTop: 14, gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()} disabled={!card}>
                <Printer />
                Print
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void copyText()} disabled={!card || copying}>
                {copying ? <span className="spinner" /> : <Copy />}
                Copy text
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void share()} disabled={!card || sharing}>
                {sharing ? <span className="spinner" /> : <Share2 />}
                Share link
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Regenerate"
                onClick={() => setNonce((value) => value + 1)}
                disabled={busy}
              >
                <RefreshCw />
              </button>
            </div>

            <div className="switch-row no-print" style={{ borderTop: "1px solid var(--line)", marginTop: 12 }}>
              <span className="small">Show the English translation under the card</span>
              <button
                type="button"
                className={`chip chip-tap ${showEnglish ? "is-on" : ""}`}
                aria-pressed={showEnglish}
                onClick={() => setShowEnglish((value) => !value)}
              >
                {showEnglish ? <Check size={13} /> : null}
                {showEnglish ? "On" : "Off"}
              </button>
            </div>
          </section>

          {sharedUrl ? (
            <div className="card card-pad no-print">
              <div className="card-title" style={{ marginBottom: 8 }}>
                <Link2 size={15} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                Share link
              </div>
              <input className="input mono" readOnly value={sharedUrl} onFocus={(event) => event.target.select()} />
              <p className="tiny muted" style={{ marginTop: 8 }}>
                Anyone with this link can read the card. It contains your allergens — not your name
                or contact details — and expires after 30 days.
              </p>
            </div>
          ) : null}

          <div className="safety no-print">
            <Info />
            <span>
              A translated card is not a guarantee. If the server hesitates, show the card to the
              kitchen directly, or choose somewhere else.
            </span>
          </div>
        </div>
      </div>

      <div className="print-page" aria-hidden="true" style={{ display: "none" }}>
        <p>{card?.title}</p>
      </div>

      <button type="button" className="link-row no-print" onClick={() => window.print()} style={{ background: "none", border: 0, width: "100%" }}>
        <span className="small muted">Tip: printing opens your browser dialog — choose “Save as PDF” for an offline copy.</span>
        <ChevronRight />
      </button>
    </div>
  );
}
