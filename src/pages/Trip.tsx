import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  Copy,
  DownloadCloud,
  Info,
  Languages,
  MapPin,
  Plane,
  Sparkles,
  TriangleAlert
} from "lucide-react";
import { SourceChip } from "../components/Layout";
import { CUISINES, CUISINE_BY_ID, guessCuisine } from "../domain/cuisines";
import { LANGUAGE_BY_CODE } from "../domain/allergens";
import { runTripPlan } from "../lib/analysis";
import { formatDateRange, tripDays } from "../lib/format";
import { useApp } from "../state/AppProvider";
import type { InferenceSource } from "../domain/types";

export function TripPage() {
  const { trip, updateTrip, applyTripPlan, markOfflineReady, profile, device, online, config, notify } = useApp();
  const [destination, setDestination] = useState(trip.destination);
  const [start, setStart] = useState(trip.startDate);
  const [end, setEnd] = useState(trip.endDate);
  const [cuisineId, setCuisineId] = useState(trip.cuisine || guessCuisine(trip.destination));
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<InferenceSource | null>(null);
  const [model, setModel] = useState("");
  const [savingOffline, setSavingOffline] = useState(false);
  const [copyingPhrases, setCopyingPhrases] = useState(false);

  const plan = trip.plan;
  const days = tripDays(start, end);
  const cardLanguage = profile.cardLanguages[0] ?? "en";
  const languageLabel = LANGUAGE_BY_CODE[cardLanguage]?.label ?? "English";
  const cuisine = CUISINE_BY_ID[cuisineId] ?? CUISINE_BY_ID.other;

  const generate = async () => {
    if (busy) return;
    if (destination.trim().length < 2) {
      notify("Add a destination first.", "warning");
      return;
    }
    if (start && end && end < start) {
      notify("Leave date must be after arrive date.", "warning");
      return;
    }
    setBusy(true);
    try {
      const result = await runTripPlan({
        destination: destination.trim(),
        days,
        cuisineId,
        cuisineLabel: cuisine.label,
        languageLabel,
        profile,
        device,
        online,
        config
      });
      setSource(result.source);
      setModel(result.model);
      updateTrip({
        destination: destination.trim(),
        startDate: start,
        endDate: end,
        cuisine: cuisineId,
        offlineReady: false
      });
      await applyTripPlan(result.data, {
        destination: destination.trim(),
        startDate: start,
        endDate: end,
        cuisine: cuisineId,
        offlineReady: false
      });
      if (result.warnings.length) notify(result.warnings[0], "warning");
      else notify("Trip plan ready. Save the offline pack before you fly.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not build a trip plan.", "error");
    } finally {
      setBusy(false);
    }
  };

  const saveOffline = async () => {
    setSavingOffline(true);
    try {
      await markOfflineReady();
    } finally {
      setSavingOffline(false);
    }
  };

  const copyPhrases = async () => {
    if (!plan || copyingPhrases) return;
    setCopyingPhrases(true);
    try {
      const text = plan.phrases
        .map((phrase) => `${phrase.text}\n(${phrase.pronunciation}) — ${phrase.english}`)
        .join("\n\n");
      await navigator.clipboard.writeText(`${plan.destination}\n\n${text}`);
      notify("Phrases copied. They work without a network.", "success");
    } catch {
      notify("Copy is blocked here. Select the phrases manually.", "warning");
    } finally {
      setCopyingPhrases(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 22 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">Trip planner</div>
          <h1>Eat well, far from home.</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            Local cuisine risks, lower-risk orders and four phrases you can point at — packaged to
            work with no signal.
          </p>
        </div>
        {trip.offlineReady ? (
          <span className="chip chip-forest">
            <Check />
            Offline pack saved
          </span>
        ) : null}
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="card-title">Where are you going?</div>
              <div className="card-note">{formatDateRange(start, end)} · {days} days</div>
            </div>
            <MapPin size={18} style={{ color: "var(--ink-3)" }} />
          </div>

          <div className="stack-sm">
            <div className="field">
              <label htmlFor="destination">Destination</label>
              <input
                id="destination"
                className="input"
                placeholder="Bangkok, Thailand"
                value={destination}
                onChange={(event) => {
                  setDestination(event.target.value);
                  setCuisineId(guessCuisine(event.target.value));
                }}
              />
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field">
                <label htmlFor="start">Arrive</label>
                <input id="start" type="date" className="input" value={start} onChange={(event) => setStart(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="end">Leave</label>
                <input id="end" type="date" className="input" value={end} min={start} onChange={(event) => setEnd(event.target.value)} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="trip-cuisine">Cuisine you expect</label>
              <select
                id="trip-cuisine"
                className="select"
                value={cuisineId}
                onChange={(event) => setCuisineId(event.target.value)}
              >
                {CUISINES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.emoji} {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="banner banner-info" style={{ marginTop: 14 }}>
            <Languages />
            <span>Phrases and card will be written in {languageLabel}. Change the card language in your profile.</span>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            style={{ marginTop: 14 }}
            onClick={() => void generate()}
            disabled={busy}
          >
            {busy ? <span className="spinner" /> : <Sparkles />}
            {busy ? "Building your plan…" : plan ? "Rebuild this plan" : "Build my trip plan"}
          </button>

          <p className="tiny muted" style={{ marginTop: 10 }}>
            Uses the cloud model for broad local knowledge. Only the destination, dates, cuisine and
            allergen names are sent.
          </p>
        </section>

        <section className="card card-pad" style={{ minHeight: 260 }}>
          {plan ? (
            <div className="stack">
              <div>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <div className="eyebrow" style={{ margin: 0 }}>Your plan</div>
                  {source ? <SourceChip source={source} suffix={model} /> : null}
                </div>
                <h2 style={{ fontSize: "1.5rem", marginBottom: 8 }}>{plan.destination}</h2>
                <p className="small" style={{ color: "var(--ink-2)" }}>{plan.summary}</p>
              </div>

              <div className="stack-sm">
                {plan.cuisineNotes.map((note) => (
                  <div key={note.cuisine} className="note-block">
                    <div className="card-title" style={{ marginBottom: 6 }}>{note.cuisine}</div>
                    <div className="label" style={{ marginBottom: 3 }}>Ask about</div>
                    <ul style={{ margin: "0 0 8px", paddingLeft: 18, fontSize: "0.84rem" }}>
                      {note.avoid.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                    <div className="label" style={{ marginBottom: 3 }}>Lower-risk orders</div>
                    <div className="wrap-row">
                      {note.safeBets.map((item) => (
                        <span key={item} className="chip chip-forest">{item}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <div className="card-title">Point-and-say phrases</div>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={copyingPhrases} onClick={() => void copyPhrases()}>
                    {copyingPhrases ? <span className="spinner" /> : <Copy />}
                    Copy all
                  </button>
                </div>
                <div className="stack-sm">
                  {plan.phrases.map((phrase) => (
                    <div key={phrase.text} className="note-block">
                      <div style={{ fontWeight: 600 }}>{phrase.text}</div>
                      <div className="tiny muted" style={{ fontStyle: "italic" }}>{phrase.pronunciation}</div>
                      <div className="tiny" style={{ marginTop: 2 }}>{phrase.english}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="card-title" style={{ marginBottom: 8 }}>Practical tips</div>
                <div className="stack-sm">
                  {plan.tips.map((tip) => (
                    <div key={tip} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                      <Check size={15} style={{ color: "var(--forest-600)", flexShrink: 0, marginTop: 3 }} />
                      <span className="small">{tip}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="row wrap-row">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void saveOffline()}
                  disabled={trip.offlineReady || savingOffline}
                >
                  <DownloadCloud />
                  {savingOffline ? <span className="spinner" /> : null}
                  {trip.offlineReady ? "Saved offline" : savingOffline ? "Saving…" : "Save offline pack"}
                </button>
                <Link className="btn btn-outline btn-sm" to={`/card?lang=${cardLanguage}`}>
                  <Languages />
                  Waiter card
                </Link>
              </div>
            </div>
          ) : (
            <div className="empty">
              <Plane />
              <h3>No plan yet</h3>
              <p className="small">
                Tell us where you are going. We will translate the risks into dishes you can actually
                order, and phrases you can point at.
              </p>
              <div className="stack-sm" style={{ marginTop: 16, textAlign: "left" }}>
                <div className="row" style={{ gap: 8 }}>
                  <CalendarDays size={15} style={{ color: "var(--forest-600)" }} />
                  <span className="small muted">Save the pack before you lose signal.</span>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <TriangleAlert size={15} style={{ color: "var(--saffron-600)" }} />
                  <span className="small muted">Buffets and shared fryers are the usual culprits.</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="safety">
        <Info />
        <span>
          Offline packs live in this browser (and your account if you sign in). They are a snapshot:
          restaurants change menus, so confirm with a person even if the plan says a dish is lower
          risk.
        </span>
      </div>
    </div>
  );
}
