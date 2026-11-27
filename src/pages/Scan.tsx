import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  Check,
  ClipboardCheck,
  Cpu,
  FileText,
  Image as ImageIcon,
  Info,
  Lock,
  ScanLine,
  Sparkles,
  X
} from "lucide-react";
import { SourceChip } from "../components/Layout";
import { CUISINES, guessCuisine } from "../domain/cuisines";
import { SAMPLE_MENUS, buildLongMenu } from "../domain/samples";
import { buildPlan, runMenuAnalysis } from "../lib/analysis";
import { fileStem } from "../lib/format";
import { formatBytes, prepareImage, type InlineImage } from "../lib/image";
import { modeLabel } from "../core/router";
import { useApp } from "../state/AppProvider";

const STAGES = [
  "Routing the request",
  "Reading the menu",
  "Applying the allergy rules",
  "Writing the privacy receipt"
];

const LONG_SAMPLE = {
  id: "long",
  title: "Twelve-course tasting menu",
  place: "Cloud fallback demo",
  cuisine: "italian",
  emoji: "🍷",
  text: ""
};

export function Scan() {
  const { profile, device, online, config, addAnalysis, notify } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [tab, setTab] = useState<"photo" | "text">("photo");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [cuisineId, setCuisineId] = useState("other");
  const [image, setImage] = useState<InlineImage | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const applySample = (id: string) => {
    if (id === LONG_SAMPLE.id) {
      setTab("text");
      setText(buildLongMenu());
      setTitle(LONG_SAMPLE.title);
      setCuisineId(LONG_SAMPLE.cuisine);
      setImage(null);
      return;
    }
    const sample = SAMPLE_MENUS.find((item) => item.id === id);
    if (!sample) return;
    setTab("text");
    setText(sample.text);
    setTitle(sample.title);
    setCuisineId(sample.cuisine);
    setImage(null);
  };

  // Deep link from the dashboard: /scan?sample=bangkok
  const sampleParam = params.get("sample");
  useEffect(() => {
    if (sampleParam) {
      applySample(sampleParam);
      const next = new URLSearchParams(params);
      next.delete("sample");
      setParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleParam]);

  useEffect(() => {
    if (!running) return;
    const timers = [800, 1900, 3200].map((ms, index) =>
      window.setTimeout(() => setStage(index + 1), ms)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [running]);

  const plan = useMemo(
    () =>
      buildPlan({
        kind: image ? "menu_image" : "menu_text",
        text: image ? "" : text,
        hasImage: Boolean(image),
        online,
        device,
        profile,
        config
      }),
    [image, text, online, device, profile, config]
  );

  const canAnalyse = image ? true : text.trim().length >= 20;

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setPreparing(true);
    try {
      const prepared = await prepareImage(file);
      setImage(prepared);
      setTab("photo");
      if (!title.trim()) setTitle(fileStem(file.name));
      notify(`Photo ready · ${prepared.width}×${prepared.height} · ${formatBytes(prepared.bytes)}`, "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not read that photo.", "error");
    } finally {
      setPreparing(false);
    }
  };

  const analyse = async () => {
    if (!canAnalyse || running) return;
    setRunning(true);
    setStage(0);
    try {
      const resolvedCuisine = cuisineId === "other" ? guessCuisine(text) : cuisineId;
      const cuisineLabel = CUISINES.find((item) => item.id === resolvedCuisine)?.label ?? "Not sure";
      const { analysis } = await runMenuAnalysis({
        text: image ? "" : text,
        image: image ?? undefined,
        title: title.trim() || (image ? "Menu photo" : "Pasted menu"),
        cuisineId: resolvedCuisine,
        cuisineLabel,
        inputKind: image ? "image" : "text",
        profile,
        device,
        online,
        config
      });

      setStage(3);
      await addAnalysis(analysis);
      for (const warning of analysis.warnings.slice(0, 1)) {
        notify(warning, "warning");
      }
      navigate(`/result/${analysis.id}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "That menu could not be analysed.", "error");
      setRunning(false);
      setStage(0);
    }
  };

  if (running) {
    return (
      <div className="stack" style={{ maxWidth: 560, margin: "6vh auto 0" }}>
        <div className="card card-pad" style={{ padding: 30 }}>
          <div className="row" style={{ gap: 10, marginBottom: 6 }}>
            <span className="spinner" style={{ color: "var(--forest-700)", width: 18, height: 18 }} />
            <span className="eyebrow" style={{ margin: 0 }}>
              Analysing
            </span>
          </div>
          <h1 style={{ fontSize: "1.9rem", marginBottom: 8 }}>
            {modeLabel(plan.mode)} · {plan.expectedSource === "ON_DEVICE" ? "on device" : plan.expectedSource === "RULES" ? "local rules" : "in cloud"}
          </h1>
          <p className="small muted" style={{ marginBottom: 18 }}>
            {plan.shortReason}. Nothing is shown until every dish has been checked against your
            profile.
          </p>

          <div className="progress" style={{ marginBottom: 18 }}>
            <span style={{ width: `${((stage + 1) / STAGES.length) * 100}%` }} />
          </div>

          <div className="stack-sm">
            {STAGES.map((label, index) => (
              <div
                key={label}
                className="row"
                style={{ gap: 9, opacity: index > stage ? 0.4 : 1, fontSize: "0.88rem" }}
              >
                {index < stage ? (
                  <Check size={15} style={{ color: "var(--forest-600)" }} />
                ) : index === stage ? (
                  <span className="spinner" style={{ color: "var(--forest-600)" }} />
                ) : (
                  <span
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: 999,
                      border: "1.5px solid var(--line-strong)",
                      display: "inline-block"
                    }}
                  />
                )}
                {label}
              </div>
            ))}
          </div>
        </div>

        <div className="safety">
          <Lock />
          <span>
            Your allergy profile is never part of a cloud request. Only the menu text or photo and
            allergen names are sent, and only when the cloud is actually used.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 22 }}>
      <header className="page-head">
        <div>
          <div className="eyebrow">Read a menu</div>
          <h1>One photo. Every dish ranked.</h1>
          <p className="lede small" style={{ marginTop: 8 }}>
            The local rule engine always runs. The model adds what rules cannot see — and can only
            raise risk, never clear a dish.
          </p>
        </div>
      </header>

      <div className="grid-2" style={{ alignItems: "start", gridTemplateColumns: "1fr" }}>
        <div className="stack">
          <div className="card card-pad">
            <div className="row-between" style={{ marginBottom: 14 }}>
              <div className="segmented" role="tablist" aria-label="Input type">
                <button
                  type="button"
                  role="tab"
                  aria-pressed={tab === "photo"}
                  onClick={() => setTab("photo")}
                >
                  <Camera size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  Photo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-pressed={tab === "text"}
                  onClick={() => setTab("text")}
                >
                  <FileText size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  Paste text
                </button>
              </div>
              <span className="chip chip-quiet">
                <Lock />
                Profile stays local
              </span>
            </div>

            {tab === "photo" ? (
              image ? (
                <div className="stack-sm">
                  <div className="photo-preview">
                    <img src={image.dataUrl} alt="Selected menu" />
                    <span className="chip">
                      <ImageIcon />
                      {image.width}×{image.height} · {formatBytes(image.bytes)}
                    </span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInput.current?.click()}>
                      Replace photo
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setImage(null);
                        if (fileInput.current) fileInput.current.value = "";
                      }}
                    >
                      <X />
                      Remove
                    </button>
                  </div>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(event) => void handleFile(event.target.files?.[0])}
                  />
                </div>
              ) : (
                <div
                  className="drop"
                  data-over={dragging}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    void handleFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label="Choose a menu photo"
                    onChange={(event) => void handleFile(event.target.files?.[0])}
                  />
                  <span className="drop-icon">
                    {preparing ? <span className="spinner" /> : <Camera />}
                  </span>
                  <div className="card-title">{preparing ? "Preparing the photo…" : "Photograph the menu"}</div>
                  <p className="small muted" style={{ marginTop: 4 }}>
                    Tap to use your camera, or drop a JPEG or PNG here. Photos are resized on this
                    device before anything else happens.
                  </p>
                  <p className="tiny muted" style={{ marginTop: 10 }}>
                    Best results: straight-on, even light, no fingers over the dish names.
                  </p>
                </div>
              )
            ) : (
              <div className="stack-sm">
                <textarea
                  className="textarea"
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    if (cuisineId === "other") setCuisineId(guessCuisine(event.target.value));
                  }}
                  placeholder={
                    "Paste a menu, or type the dishes you are choosing between.\n\nExample:\nPad Thai — rice noodles, prawns, egg, peanuts\nGreen curry — chicken, coconut milk, Thai aubergine"
                  }
                  aria-label="Menu text"
                />
                <div className="row-between">
                  <span className="tiny muted">{text.length.toLocaleString()} characters</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setText("");
                      setTitle("");
                      setCuisineId("other");
                    }}
                    disabled={!text}
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            <hr className="divider" />

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="restaurant">Restaurant or menu name</label>
                <input
                  id="restaurant"
                  className="input"
                  placeholder="e.g. Ruen Mallika"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cuisine">Cuisine</label>
                <select
                  id="cuisine"
                  className="select"
                  value={cuisineId}
                  onChange={(event) => setCuisineId(event.target.value)}
                >
                  {CUISINES.map((cuisine) => (
                    <option key={cuisine.id} value={cuisine.id}>
                      {cuisine.emoji} {cuisine.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="current-cuisine-note" style={{ marginTop: 12 }}>
              {(() => {
                const cuisine = CUISINES.find((item) => item.id === cuisineId);
                if (!cuisine) return null;
                return (
                  <p className="tiny muted">
                    <Info size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                    {cuisine.watchOut}
                  </p>
                );
              })()}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              style={{ marginTop: 18 }}
              onClick={() => void analyse()}
              disabled={!canAnalyse}
            >
              <Sparkles />
              {canAnalyse ? "Analyse this menu" : "Add a photo or at least 20 characters"}
            </button>
          </div>

          <div className="card card-pad">
            <div className="card-head">
              <div>
                <div className="card-title">Real menus to try</div>
                <div className="card-note">Each one hides allergens in the base layer.</div>
              </div>
            </div>
            <div className="stack-sm">
              {SAMPLE_MENUS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="list-row"
                  style={{ width: "100%", background: "none", border: 0, borderBottom: "1px solid var(--line)", textAlign: "left" }}
                  onClick={() => applySample(sample.id)}
                >
                  <span className="thumb" style={{ fontSize: "1.2rem" }}>{sample.emoji}</span>
                  <span className="list-row-main">
                    <span className="list-row-title" style={{ display: "block" }}>
                      {sample.title}
                    </span>
                    <span className="list-row-sub">{sample.place} · {sample.language}</span>
                  </span>
                  <ArrowRight size={16} style={{ color: "var(--ink-4)" }} />
                </button>
              ))}
              <button
                type="button"
                className="list-row"
                style={{ width: "100%", background: "none", border: 0, textAlign: "left" }}
                onClick={() => applySample(LONG_SAMPLE.id)}
              >
                <span className="thumb" style={{ fontSize: "1.2rem" }}>{LONG_SAMPLE.emoji}</span>
                <span className="list-row-main">
                  <span className="list-row-title" style={{ display: "block" }}>
                    {LONG_SAMPLE.title}
                  </span>
                  <span className="list-row-sub">
                    Over the on-device limit — forces the cloud path with chunking
                  </span>
                </span>
                <ArrowRight size={16} style={{ color: "var(--ink-4)" }} />
              </button>
            </div>
          </div>
        </div>

        <aside className="stack">
          <section className="card card-pad">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div className="card-title">Planned route</div>
              <SourceChip source={plan.expectedSource} />
            </div>
            <dl className="kv">
              <dt>Mode</dt>
              <dd>{modeLabel(plan.mode)}</dd>
              <dt>On-device model</dt>
              <dd>
                {device === "available"
                  ? "Ready"
                  : device === "unavailable"
                    ? "Unavailable"
                    : device === "downloadable"
                      ? "Downloadable — cloud until set up"
                      : device}
              </dd>
              <dt>Privacy setting</dt>
              <dd style={{ textTransform: "capitalize" }}>{profile.privacyMode}</dd>
              <dt>Input size</dt>
              <dd>{image ? "1 photo" : `${text.length.toLocaleString()} chars`}</dd>
            </dl>
            <hr className="divider" />
            <p className="small muted" style={{ lineHeight: 1.55 }}>
              {plan.reason}
            </p>
          </section>

          <section className="card card-pad">
            <div className="card-title" style={{ marginBottom: 10 }}>
              Your allergens
            </div>
            <div className="wrap-row" style={{ marginBottom: 12 }}>
              {profile.allergens.length === 0 ? (
                <span className="chip chip-saffron">No allergens set</span>
              ) : (
                profile.allergens.map((allergen) => (
                  <span key={allergen.id} className="chip">
                    {allergen.id.replace("_", " ")}
                    <span style={{ opacity: 0.6 }}>· {allergen.severity}</span>
                  </span>
                ))
              )}
            </div>
            <p className="tiny muted">
              The model is told your allergens and severity, never your name, contact or history.
            </p>
          </section>

          <div className="safety">
            <ClipboardCheck />
            <span>
              <strong>What this cannot tell you:</strong> whether a kitchen actually avoids
              cross-contact. Use the questions on each dish with a real person.
            </span>
          </div>

          {device === "unavailable" && !online ? (
            <div className="banner banner-warn">
              <Cpu />
              <span>Offline with no on-device model: local rules only. Menu text cannot be read.</span>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
