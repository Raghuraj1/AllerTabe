import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  Camera,
  ChevronRight,
  Cpu,
  Globe2,
  Lock,
  Plane,
  ScanLine,
  ShieldCheck,
  Sparkles,
  TriangleAlert
} from "lucide-react";
import { CountsBar, RiskCounts } from "../components/badges";
import { SourceChip } from "../components/Layout";
import { ALLERGEN_BY_ID, formatAllergenList } from "../domain/allergens";
import { CUISINE_BY_ID } from "../domain/cuisines";
import { headline } from "../domain/riskEngine";
import { relativeTime } from "../lib/format";
import { useApp } from "../state/AppProvider";
import { SAMPLE_MENUS } from "../domain/samples";
import { useMemo } from "react";

export function Dashboard() {
  const { profile, analyses, saved, trip, device, live, online } = useApp();
  const navigate = useNavigate();
  const last = analyses[0];

  const demoMenu = useMemo(() => {
    const pick = SAMPLE_MENUS[Math.floor(Math.random() * SAMPLE_MENUS.length)];
    return pick ?? SAMPLE_MENUS[0];
  }, []);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <section className="hero">
        <div className="eyebrow">Hybrid AI · Firebase AI Logic</div>
        <h1>
          Know before
          <br />
          you <em>order.</em>
        </h1>
        <p className="lede">
          Photograph any menu. AllerTable reads it, flags the dishes that put you at risk, and hands
          you the exact questions to ask the kitchen — in the server&apos;s language.
        </p>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => navigate(`/scan?sample=${demoMenu.id}`)}
          >
            <Camera />
            Try a sample menu
          </button>
          <Link className="btn btn-outline btn-lg" to="/scan">
            <ScanLine />
            Scan your own
          </Link>
          <Link className="btn btn-ghost btn-lg" to="/how-it-works">
            How it works
            <ArrowRight />
          </Link>
        </div>

        <div className="hero-meta">
          <div className="hero-stat">
            <strong>{analyses.length}</strong>
            <span>menus read</span>
          </div>
          <div className="hero-stat">
            <strong>{profile.allergens.length}</strong>
            <span>allergens tracked</span>
          </div>
          <div className="hero-stat">
            <strong>{saved.length}</strong>
            <span>dishes saved</span>
          </div>
          <div className="hero-stat">
            <strong>{device === "available" ? "On device" : live ? "Cloud" : "Demo"}</strong>
            <span>inference mode</span>
          </div>
        </div>
      </section>

      {!online ? (
        <div className="banner banner-warn">
          <Globe2 />
          <span>
            You are offline. On-device menus and your saved cards still work; anything that needs the
            cloud will wait.
          </span>
        </div>
      ) : null}

      <section className="grid-3">
        <Link to="/scan" className="card card-pad" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="thumb">
              <ScanLine />
            </span>
            <ChevronRight size={18} style={{ color: "var(--ink-4)" }} />
          </div>
          <div className="card-title" style={{ marginTop: 14 }}>
            Read a menu
          </div>
          <p className="card-note" style={{ marginTop: 4 }}>
            Photo, paste, or one of four real-world menus. Risk-ranked in seconds.
          </p>
        </Link>

        <Link
          to="/card"
          className="card card-pad"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="thumb">
              <Sparkles />
            </span>
            <ChevronRight size={18} style={{ color: "var(--ink-4)" }} />
          </div>
          <div className="card-title" style={{ marginTop: 14 }}>
            Waiter card
          </div>
          <p className="card-note" style={{ marginTop: 4 }}>
            A polite allergy card in 16 languages, ready to print or show.
          </p>
        </Link>

        <Link
          to="/trip"
          className="card card-pad"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="thumb">
              <Plane />
            </span>
            <ChevronRight size={18} style={{ color: "var(--ink-4)" }} />
          </div>
          <div className="card-title" style={{ marginTop: 14 }}>
            {trip.destination ? "Your trip" : "Plan a trip"}
          </div>
          <p className="card-note" style={{ marginTop: 4 }}>
            {trip.destination
              ? `${trip.destination} · ${trip.plan ? "plan ready" : "add a plan"}`
              : "Cuisine risks, local phrases, and an offline pack."}
          </p>
        </Link>
      </section>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="card-title">Recent menus</div>
              <div className="card-note">Everything stays on this device unless you sign in.</div>
            </div>
            {last ? (
              <span className="chip chip-quiet">{analyses.length}</span>
            ) : null}
          </div>

          {analyses.length === 0 ? (
            <div className="empty">
              <ScanLine />
              <h3>No menus yet</h3>
              <p className="small">
                Start with a sample menu — a Bangkok street-food list with peanuts, shrimp paste and
                fish sauce hidden in the sauces.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 12 }}
                onClick={() => navigate("/scan?sample=bangkok")}
              >
                Open the Bangkok menu
              </button>
            </div>
          ) : (
            <div>
              {analyses.slice(0, 4).map((analysis) => (
                <Link key={analysis.id} to={`/result/${analysis.id}`} className="list-row">
                  <span className="thumb">
                    <ShieldCheck />
                  </span>
                  <span className="list-row-main">
                    <span className="list-row-title" style={{ display: "block" }}>
                      {analysis.title}
                    </span>
                    <span className="list-row-sub">
                      {analysis.dishes.length} dishes · {headline(analysis.summary, analysis.dishes.length)} ·{" "}
                      {relativeTime(analysis.createdAt)}
                    </span>
                    <span style={{ display: "block", marginTop: 7 }}>
                      <CountsBar summary={analysis.summary} />
                    </span>
                  </span>
                  <ChevronRight size={17} style={{ color: "var(--ink-4)" }} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="stack">
          <section className="card card-pad">
            <div className="card-head">
              <div className="card-title">Your table</div>
              <Link className="small" to="/profile">
                Edit
              </Link>
            </div>

            <div className="wrap-row" style={{ marginBottom: 14 }}>
              {profile.allergens.length === 0 ? (
                <span className="chip chip-saffron">
                  <TriangleAlert /> No allergens set
                </span>
              ) : (
                profile.allergens.map((allergen) => (
                  <span key={allergen.id} className="chip">
                    <span aria-hidden="true">{ALLERGEN_BY_ID[allergen.id]?.emoji}</span>
                    {ALLERGEN_BY_ID[allergen.id]?.short}
                  </span>
                ))
              )}
            </div>

            <p className="small muted" style={{ marginBottom: 12 }}>
              {profile.allergens.length
                ? `${formatAllergenList(profile.allergens.map((a) => a.id))}. `
                : "Select allergens to unlock menu analysis. "}
              {profile.privacyMode === "strict"
                ? "Strict mode: the cloud is never called."
                : profile.privacyMode === "cloud"
                  ? "Quality mode: difficult menus go to the cloud."
                  : "Balanced: photos stay local, long menus use the cloud."}
            </p>

            <div className="row" style={{ gap: 6 }}>
              <span className={`chip ${profile.privacyMode === "strict" ? "chip-forest" : "chip-quiet"}`}>
                <Lock />
                {profile.privacyMode === "strict" ? "Strictly local" : "Hybrid"}
              </span>
              <span className="chip chip-quiet">
                <Cpu />
                {device === "available" ? "Device ready" : "Rules ready"}
              </span>
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div className="card-title">Saved dishes</div>
              <Link className="small" to="/saved">
                All {saved.length > 0 ? `(${saved.length})` : ""}
              </Link>
            </div>
            {saved.length === 0 ? (
              <p className="small muted">
                <Bookmark size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                Save a dish from a menu reading to build your own safe order list.
              </p>
            ) : (
              <div className="stack-sm">
                {saved.slice(0, 3).map((dish) => (
                  <div key={dish.id} className="row-between">
                    <span className="small" style={{ fontWeight: 500 }}>
                      {dish.name}
                    </span>
                    <span className="tiny muted">{CUISINE_BY_ID[dish.cuisine]?.label ?? dish.cuisine}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {last ? (
            <section className="card card-pad">
              <div className="card-title" style={{ marginBottom: 8 }}>
                Last reading
              </div>
              <div className="row" style={{ gap: 6, marginBottom: 10 }}>
                <SourceChip source={last.source} suffix={`${last.latencyMs} ms`} />
              </div>
              <RiskCounts summary={last.summary} />
            </section>
          ) : null}
        </div>
      </div>

      <section className="card card-pad">
        <div className="row-between" style={{ marginBottom: 16 }}>
          <div>
            <div className="card-title">On-device first, cloud when it matters</div>
            <div className="card-note">
              One model call, two possible homes. The router decides per request, then shows you
              where it ran.
            </div>
          </div>
          <Link className="btn btn-sm btn-outline" to="/how-it-works">
            Details
          </Link>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step-num">1</span>
            <h3>Local rules always run</h3>
            <p>
              A reviewable lexicon of 14 allergens across 20+ languages, plus cuisine priors for
              hidden fish sauce, ghee, shrimp paste and shared fryers.
            </p>
          </div>
          <div className="step">
            <span className="step-num">2</span>
            <h3>Gemini Nano reads short menus</h3>
            <p>
              Photos and short text go to Chrome&apos;s built-in model. The menu and your condition
              never leave the device.
            </p>
          </div>
          <div className="step">
            <span className="step-num">3</span>
            <h3>Cloud for dense or foreign menus</h3>
            <p>
              Long tasting menus and unfamiliar scripts route to Gemini in the cloud — menu text and
              allergen names only, never your identity.
            </p>
          </div>
        </div>
      </section>

      <p className="tiny muted center" style={{ maxWidth: "60ch", margin: "0 auto" }}>
        AllerTable is a decision aid, not a medical device. It never declares a dish safe. Always
        confirm ingredients and cross-contact with the kitchen, and carry your prescribed medication.
      </p>
    </div>
  );
}
