import type {
  AIDish,
  AIMatchFlag,
  AIMenuResult,
  TripPlan,
  WaiterCard
} from "../domain/types";

const LIKELIHOODS: AIMatchFlag["likelihood"][] = ["contains", "likely", "possible", "unlikely"];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown, max = 400): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asStringArray(value: unknown, maxItems = 24, itemMax = 160): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const text = asString(item, itemMax);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function hasVisibleText(value: string): boolean {
  return /[\p{L}\p{N}]/u.test(value);
}

export function sanitizeAllergenFlag(raw: unknown): AIMatchFlag | null {
  const record = asRecord(raw);
  if (!record) return null;
  const allergen = asString(record.allergen, 60).toLowerCase().replace(/\s+/g, "_");
  if (!allergen) return null;
  const likelihood = asString(record.likelihood, 20).toLowerCase();
  if (!LIKELIHOODS.includes(likelihood as AIMatchFlag["likelihood"])) return null;
  return {
    allergen,
    likelihood: likelihood as AIMatchFlag["likelihood"],
    evidence: asString(record.evidence, 160)
  };
}

export function sanitizeDish(raw: unknown): AIDish | null {
  const record = asRecord(raw);
  if (!record) return null;
  const name = asString(record.name, 120);
  if (!name || !hasVisibleText(name)) return null;

  const flags = Array.isArray(record.allergenFlags)
    ? record.allergenFlags.map(sanitizeAllergenFlag).filter((flag): flag is AIMatchFlag => Boolean(flag))
    : [];

  return {
    name,
    section: asString(record.section, 60) || undefined,
    description: asString(record.description, 600),
    ingredients: asStringArray(record.ingredients, 24, 80),
    allergenFlags: flags.slice(0, 30),
    hiddenRisks: asStringArray(record.hiddenRisks, 8, 160),
    confidence: Math.min(1, Math.max(0, asNumber(record.confidence, 0.5))),
    note: asString(record.note, 200) || undefined
  };
}

function dishKey(dish: AIDish): string {
  return `${dish.name} ${dish.description}`.toLowerCase().replace(/\s+/g, " ").trim();
}

function mergeDish(target: AIDish, source: AIDish): void {
  target.ingredients = asStringArray([...target.ingredients, ...source.ingredients], 24, 80);
  target.hiddenRisks = asStringArray([...target.hiddenRisks, ...source.hiddenRisks], 8, 160);
  const flagKeys = new Set(
    target.allergenFlags.map((flag) => `${flag.allergen}|${flag.likelihood}|${flag.evidence}`)
  );
  for (const flag of source.allergenFlags) {
    const key = `${flag.allergen}|${flag.likelihood}|${flag.evidence}`;
    if (!flagKeys.has(key)) {
      flagKeys.add(key);
      target.allergenFlags.push(flag);
    }
  }
  target.confidence = Math.max(target.confidence, source.confidence);
}

/** Validates a single model response. Invalid dishes are dropped, never guessed. */
export function sanitizeMenuResult(raw: unknown): AIMenuResult {
  const record = asRecord(raw) ?? {};
  const rawDishes = Array.isArray(record.dishes) ? record.dishes : [];
  const byKey = new Map<string, AIDish>();

  for (const item of rawDishes.slice(0, 120)) {
    const dish = sanitizeDish(item);
    if (!dish) continue;
    const key = dishKey(dish);
    const existing = byKey.get(key);
    if (existing) mergeDish(existing, dish);
    else byKey.set(key, dish);
  }

  return {
    dishes: [...byKey.values()],
    menuLanguage: asString(record.menuLanguage, 60) || "Unknown",
    cuisine: asString(record.cuisine, 80),
    notes: asStringArray(record.notes, 8, 200)
  };
}

/** Combines per-chunk results, removing dishes that appear in more than one chunk. */
export function mergeMenuResults(results: AIMenuResult[]): AIMenuResult {
  const byKey = new Map<string, AIDish>();
  const notes: string[] = [];
  let menuLanguage = "";
  let cuisine = "";

  for (const result of results) {
    if (!menuLanguage && result.menuLanguage && result.menuLanguage !== "Unknown") {
      menuLanguage = result.menuLanguage;
    }
    if (!cuisine && result.cuisine) cuisine = result.cuisine;
    for (const note of result.notes) {
      if (!notes.includes(note)) notes.push(note);
    }
    for (const dish of result.dishes) {
      const key = dishKey(dish);
      const existing = byKey.get(key);
      if (existing) mergeDish(existing, dish);
      else byKey.set(key, dish);
    }
  }

  return {
    dishes: [...byKey.values()],
    menuLanguage: menuLanguage || "Unknown",
    cuisine,
    notes: notes.slice(0, 8)
  };
}

export interface WaiterCardData {
  title: string;
  lines: string[];
  english: string[];
}

export function sanitizeWaiterCard(raw: unknown, fallbackTitle = "Allergy card"): WaiterCardData | null {
  const record = asRecord(raw);
  if (!record) return null;
  const lines = asStringArray(record.lines, 8, 400);
  if (lines.length === 0) return null;
  const english = asStringArray(record.english, 8, 400);
  return {
    title: asString(record.title, 120) || fallbackTitle,
    lines,
    english: english.length === lines.length ? english : english.slice(0, lines.length)
  };
}

export type TripPlanData = Omit<TripPlan, "destination">;

export function sanitizeTripPlan(raw: unknown): TripPlanData | null {
  const record = asRecord(raw);
  if (!record) return null;

  const summary = asString(record.summary, 600);
  if (!summary) return null;

  const cuisineNotes = (Array.isArray(record.cuisineNotes) ? record.cuisineNotes : [])
    .slice(0, 4)
    .map((item) => {
      const note = asRecord(item);
      if (!note) return null;
      const cuisine = asString(note.cuisine, 80);
      const avoid = asStringArray(note.avoid, 6, 160);
      const safeBets = asStringArray(note.safeBets, 6, 120);
      if (!cuisine || avoid.length === 0 || safeBets.length === 0) return null;
      return { cuisine, avoid, safeBets };
    })
    .filter((note): note is { cuisine: string; avoid: string[]; safeBets: string[] } => Boolean(note));

  const phrases = (Array.isArray(record.phrases) ? record.phrases : [])
    .slice(0, 8)
    .map((item) => {
      const phrase = asRecord(item);
      if (!phrase) return null;
      const text = asString(phrase.text, 240);
      const english = asString(phrase.english, 240);
      if (!text || !english) return null;
      return {
        text,
        pronunciation: asString(phrase.pronunciation, 160),
        english
      };
    })
    .filter(
      (phrase): phrase is { text: string; pronunciation: string; english: string } => Boolean(phrase)
    );

  const tips = asStringArray(record.tips, 8, 200);

  if (cuisineNotes.length === 0 || phrases.length === 0 || tips.length === 0) return null;

  return { summary, cuisineNotes, phrases, tips };
}

export function sanitizeWaiterCardModel(data: WaiterCardData, language: string, languageLabel: string): WaiterCard {
  return {
    language,
    languageLabel,
    title: data.title,
    lines: data.lines,
    english: data.english
  };
}
