import { ALLERGEN_BY_ID, SEVERITY_BY_ID, allergenLabel } from "./allergens";
import { ALLERGEN_TERMS, TERM_NEGATIONS } from "./lexicon";
import { CUISINE_BY_ID } from "./cuisines";
import type {
  AIDish,
  AIMenuResult,
  AllergenId,
  DishAnalysis,
  MatchSource,
  MatchedTerm,
  RiskLevel,
  RiskSummary,
  Severity,
  UserAllergen
} from "./types";

const MAX_EVIDENCE = 6;
const MAX_DISHES = 120;

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`]/g, "")
    .replace(
      /[^a-z0-9\u00c0-\u024f\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u0900-\u097f\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

const termCache = new Map<string, string>();

function normaliseTerm(term: string): string {
  const cached = termCache.get(term);
  if (cached !== undefined) return cached;
  const value = normalizeText(term);
  termCache.set(term, value);
  return value;
}

/** Match a normalised term against normalised text. */
function containsNormalized(haystack: string, term: string): boolean {
  if (!term) return false;
  // Scripts written without spaces (CJK) and non-Latin scripts need substring
  // matching; a word-boundary test would never fire on 花生酱.
  if (/[^\x00-\x7f]/.test(term)) {
    return haystack.includes(term);
  }
  return ` ${haystack} `.includes(` ${term} `);
}

export function containsTerm(haystack: string, rawTerm: string): boolean {
  return containsNormalized(normalizeText(haystack), normaliseTerm(rawTerm));
}

const PLANT_BASES = [
  "coconut",
  "almond",
  "soy",
  "soya",
  "oat",
  "rice",
  "cashew",
  "peanut",
  "hazelnut",
  "hemp",
  "flax",
  "macadamia",
  "pea",
  "pistachio",
  "walnut",
  "sesame",
  "banana",
  "potato",
  "tapioca",
  "quinoa",
  "spelt",
  "rye",
  "barley",
  "sunflower",
  "pumpkin",
  "cocoa",
  "shea",
  "apple"
];

const DAIRY_WORDS = new Set([
  "milk",
  "cream",
  "creamy",
  "butter",
  "buttermilk",
  "cheese",
  "yoghurt",
  "yogurt",
  "whey",
  "casein",
  "caseinate",
  "lactose",
  "paneer",
  "curd",
  "lassi",
  "raita",
  "kefir",
  "custard",
  "latte",
  "creme",
  "leche",
  "mantequilla",
  "queso",
  "burro",
  "formaggio",
  "panna",
  "leite",
  "manteiga",
  "queijo",
  "milch",
  "sahne",
  "doodh",
  "makhan",
  "sut",
  "tereyagi",
  "peynir",
  "kaymak",
  "crema",
  "nata",
  "gelato",
  "helado",
  "milkshake",
  "ice cream"
]);

const WHEAT_GENERIC = new Set([
  "bread",
  "breads",
  "breadcrumbs",
  "flour",
  "flours",
  "pasta",
  "pastas",
  "noodle",
  "noodles",
  "batter",
  "pastry",
  "pastries",
  "cracker",
  "crackers",
  "panko",
  "couscous",
  "semolina",
  "spaghetti",
  "penne",
  "macaroni",
  "lasagna",
  "lasagne",
  "gnocchi",
  "ramen",
  "udon",
  "soba",
  "tortilla",
  "tortillas",
  "pita",
  "naan",
  "roti",
  "chapati",
  "dumpling",
  "dumplings",
  "wonton",
  "wontons",
  "bao",
  "croissant",
  "croissants",
  "baguette",
  "baguettes",
  "pierogi"
]);

const FRIED_RISK =
  /\b(?:deep[- ]?fried|fried chicken|french fries|fries|tempura|fritter|fritters|churro|churros|karaage|calamari|onion rings|doughnut|doughnuts|donut|donuts|croquette|croquettes|croqueta|croquetas)\b/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A dish can honestly say "gluten free", "dairy-free" or "peanut free".
 * Those words are not evidence that the allergen is present.
 */
function isFreeFrom(term: string, haystack: string): boolean {
  const escaped = escapeRegExp(term);

  // "<term> free", "<term>-free", "free from <term>", "without <term>", "no <term>"
  if (new RegExp(`(?:^| )${escaped} (?:free|free from)(?= |$)`).test(haystack)) return true;
  if (new RegExp(`(?:free from|without|no) ${escaped}(?= |$)`).test(haystack)) return true;

  // "gluten-free bread" / "dairy-free cream": the generic term itself is the
  // thing being declared free from. Only apply this to generic terms so a
  // menu line like "gluten-free options; bread contains wheat" still flags.
  if (WHEAT_GENERIC.has(term) && new RegExp(`(?:gluten|wheat) free ${escaped}(?= |$)`).test(haystack)) {
    return true;
  }
  if (
    DAIRY_WORDS.has(term) &&
    new RegExp(`(?:dairy|milk|non dairy) free ${escaped}(?= |$)`).test(haystack)
  ) {
    return true;
  }

  return false;
}

function isPlantBasedDairy(term: string, haystack: string): boolean {
  if (!DAIRY_WORDS.has(term)) return false;
  const escaped = escapeRegExp(term);
  const base = `(?:${PLANT_BASES.join("|")})`;

  // "coconut milk", "almond butter", "oat yogurt", "coconut ice cream".
  if (new RegExp(`(?:^| )${base} (?:ice )?${escaped}(?= |$)`).test(haystack)) return true;
  // "cream of coconut".
  if (term === "cream" && /(?:^| )cream of coconut(?= |$)/.test(haystack)) return true;
  return false;
}

function isNegated(allergen: AllergenId, term: string, haystack: string): boolean {
  const normalised = normaliseTerm(term);

  if (isFreeFrom(normalised, haystack)) return true;

  if (allergen === "milk" && isPlantBasedDairy(normalised, haystack)) return true;

  const rules = TERM_NEGATIONS[allergen];
  if (!rules) return false;
  return rules.some(
    (rule) =>
      normaliseTerm(rule.term) === normalised &&
      rule.unless.some((unless) => containsNormalized(haystack, normaliseTerm(unless)))
  );
}

function allText(dish: AIDish): string {
  return normalizeText([dish.name, dish.section ?? "", dish.description, ...(dish.ingredients ?? [])].join(" "));
}

function sourceForTerm(
  term: string,
  name: string,
  description: string,
  ingredients: string
): MatchSource {
  const normalised = normaliseTerm(term);
  if (containsNormalized(name, normalised)) return "name";
  if (containsNormalized(description, normalised)) return "description";
  if (containsNormalized(ingredients, normalised)) return "ingredient";
  return "ingredient";
}

function addMatch(list: MatchedTerm[], match: MatchedTerm): void {
  const key = `${match.allergen}|${normaliseTerm(match.term)}`;
  const existing = list.find((item) => `${item.allergen}|${normaliseTerm(item.term)}` === key);
  if (existing) {
    if (!existing.note && match.note) existing.note = match.note;
    if (!existing.likelihood && match.likelihood) existing.likelihood = match.likelihood;
    return;
  }
  list.push(match);
}

const LIKELIHOOD_RANK: Record<string, number> = {
  contains: 4,
  likely: 3,
  possible: 2,
  unlikely: 0
};

function coerceAllergen(value: string): AllergenId | null {
  const key = normalizeText(value).replace(/\s+/g, "_");
  const aliases: Record<string, AllergenId> = {
    peanut: "peanut",
    peanuts: "peanut",
    groundnut: "peanut",
    groundnuts: "peanut",
    tree_nut: "tree_nut",
    tree_nuts: "tree_nut",
    nuts: "tree_nut",
    nut: "tree_nut",
    milk: "milk",
    dairy: "milk",
    dairy_products: "milk",
    milk_dairy: "milk",
    milk_protein: "milk",
    lactose: "milk",
    egg: "egg",
    eggs: "egg",
    wheat: "wheat",
    gluten: "wheat",
    wheat_gluten: "wheat",
    soy: "soy",
    soya: "soy",
    soybean: "soy",
    soybeans: "soy",
    fish: "fish",
    shellfish: "shellfish",
    crustacean: "shellfish",
    crustaceans: "shellfish",
    crustacean_shellfish: "shellfish",
    shrimp: "shellfish",
    sesame: "sesame",
    sesame_seeds: "sesame",
    mustard: "mustard",
    celery: "celery",
    lupin: "lupin",
    sulphites: "sulphites",
    sulfites: "sulphites",
    sulphur_dioxide: "sulphites",
    sulfur_dioxide: "sulphites",
    mollusc: "mollusc",
    molluscs: "mollusc",
    mollusks: "mollusc"
  };
  return aliases[key] ?? null;
}

export interface DishAnalysisInput {
  dish: AIDish;
  allergens: UserAllergen[];
  cuisineId: string;
}

export function analyseDish({ dish, allergens, cuisineId }: DishAnalysisInput): DishAnalysis {
  const name = normalizeText(dish.name ?? "");
  const description = normalizeText(dish.description ?? "");
  const ingredients = normalizeText((dish.ingredients ?? []).join(" "));
  const haystack = normalizeText([dish.name, dish.section ?? "", dish.description, ...(dish.ingredients ?? [])].join(" "));
  // Risk can only be "low" when the menu actually described the dish. A name
  // alone is not evidence of anything, so name-only dishes stay "unknown".
  const descriptive = normalizeText([dish.description ?? "", ...(dish.ingredients ?? [])].join(" "));
  const matched: MatchedTerm[] = [];
  let aiContains = false;
  let aiLikely = false;
  let aiPossible = false;
  const cuisine = CUISINE_BY_ID[cuisineId];

  const userAllergenMap = new Map(allergens.map((a) => [a.id, a]));

  // 1) Deterministic lexicon matches. These can never be removed by the model.
  for (const userAllergen of allergens) {
    const terms = ALLERGEN_TERMS[userAllergen.id] ?? [];
    for (const term of terms) {
      if (isNegated(userAllergen.id, term, haystack)) continue;
      if (!containsNormalized(haystack, normaliseTerm(term))) continue;
      addMatch(matched, {
        allergen: userAllergen.id,
        term,
        source: sourceForTerm(term, name, description, ingredients),
        likelihood: "contains"
      });
    }
  }

  // 2) Cuisine-aware hidden ingredient priors.
  if (cuisine) {
    for (const hidden of cuisine.hidden) {
      if (!userAllergenMap.has(hidden.allergen)) continue;
      for (const term of hidden.terms) {
        if (isFreeFrom(normaliseTerm(term), haystack)) continue;
        if (!containsNormalized(haystack, normaliseTerm(term))) continue;
        addMatch(matched, {
          allergen: hidden.allergen,
          term,
          source: "cuisine",
          note: hidden.note,
          likelihood: "possible"
        });
      }
    }
  }

  // 3) Model flags. They may only add signal.
  for (const flag of dish.allergenFlags ?? []) {
    const allergen = coerceAllergen(flag.allergen);
    if (!allergen || !userAllergenMap.has(allergen)) continue;
    const likelihood = flag.likelihood;
    if (likelihood === "unlikely") continue;
    if (likelihood === "contains") aiContains = true;
    if (likelihood === "likely") aiLikely = true;
    if (likelihood === "possible") aiPossible = true;
    addMatch(matched, {
      allergen,
      term: (flag.evidence || "model flag").slice(0, 120),
      source: "ai",
      likelihood: likelihood === "contains" ? "contains" : likelihood === "likely" ? "likely" : "possible",
      note: flag.evidence ? undefined : "The model flagged this without quoting the menu."
    });
  }

  // Never truncate before risk is decided: a seventh match can still be the
  // user's most severe allergen.
  const allMatches = matched;
  const allergenIds = [...new Set(allMatches.map((m) => m.allergen))];

  const highestSeverity = allergenIds.reduce<Severity>((worst, id) => {
    const severity = userAllergenMap.get(id)?.severity ?? "preference";
    const rank: Record<Severity, number> = {
      anaphylaxis: 4,
      moderate: 3,
      avoidance: 2,
      preference: 1
    };
    return rank[severity] > rank[worst] ? severity : worst;
  }, "preference");

  const hasLexiconContains = allMatches.some(
    (m) => (m.source === "name" || m.source === "description" || m.source === "ingredient") && Boolean(m.term)
  );
  const hasCuisinePrior = allMatches.some((m) => m.source === "cuisine");
  const friedRisk = allergens.length > 0 && FRIED_RISK.test(haystack);
  const strictSeverity = highestSeverity !== "preference";

  let risk: RiskLevel;
  if (aiContains) {
    risk = strictSeverity ? "avoid" : "caution";
  } else if (hasLexiconContains) {
    risk = strictSeverity ? "avoid" : "caution";
  } else if (aiLikely) {
    risk = highestSeverity === "anaphylaxis" ? "avoid" : strictSeverity ? "high" : "caution";
  } else if (aiPossible || hasCuisinePrior) {
    risk =
      highestSeverity === "anaphylaxis" || highestSeverity === "moderate" ? "high" : "caution";
  } else if (friedRisk) {
    // Shared fryers are a cross-contact risk, so "no flag found" would be
    // misleading even when no ingredient term matched.
    risk = "caution";
  } else if (descriptive.length >= 12) {
    risk = "low";
  } else {
    risk = "unknown";
  }

  const severityBoost = highestSeverity === "anaphylaxis" ? 12 : highestSeverity === "moderate" ? 7 : 0;
  const maxRank = Math.max(
    0,
    ...allMatches.map((m) => LIKELIHOOD_RANK[m.likelihood ?? "contains"] ?? LIKELIHOOD_RANK.contains)
  );
  const computedScore =
    (maxRank / LIKELIHOOD_RANK.contains) * 85 +
    Math.min(MAX_EVIDENCE, allMatches.length) * 2 +
    severityBoost;
  const scoreFloor = risk === "avoid" ? 85 : risk === "high" ? 65 : risk === "caution" ? 35 : 0;
  const riskScore = Math.min(100, Math.max(scoreFloor, Math.round(computedScore)));

  const confidenceBase = haystack.length >= 40 ? 0.55 : haystack.length >= 12 ? 0.4 : 0.2;
  const confidence = Math.min(
    0.95,
    confidenceBase +
      Math.min(0.25, (dish.ingredients?.length ?? 0) * 0.05) +
      (typeof dish.confidence === "number" ? Math.min(0.15, dish.confidence * 0.15) : 0)
  );

  const hiddenRisks = [
    ...new Set([
      ...(dish.hiddenRisks ?? []),
      ...allMatches.filter((m) => m.note).map((m) => m.note as string),
      ...(friedRisk ? ["Fried items often share a fryer with other allergens."] : [])
    ])
  ].slice(0, 4);

  const questions = buildQuestions(allergens, allMatches, cuisineId);
  if (friedRisk && allergens.length > 0) {
    questions.unshift("Is this cooked in a shared fryer with other allergens? Can it be cooked in a clean pan?");
  }

  return {
    id: `${slug(dish.name)}-${hashId([dish.name, dish.description, ...(dish.ingredients ?? [])].join("|"))}`,
    name: dish.name?.trim() || "Unnamed dish",
    section: dish.section,
    description: (dish.description ?? "").trim(),
    ingredients: (dish.ingredients ?? []).filter(Boolean).slice(0, 24),
    risk,
    riskScore,
    matched: allMatches.slice(0, MAX_EVIDENCE),
    hiddenRisks,
    questions: [...new Set(questions)].slice(0, 4),
    confidence: Number(confidence.toFixed(2)),
    aiNote: dish.note?.trim() || undefined
  };
}

export function buildQuestions(
  allergens: UserAllergen[],
  matches: MatchedTerm[],
  cuisineId: string
): string[] {
  const questions: string[] = [];
  const flagged = [...new Set(matches.map((m) => m.allergen))];
  const cuisine = CUISINE_BY_ID[cuisineId];

  for (const allergen of flagged) {
    const label = allergenLabel(allergen);
    questions.push(
      `Does this dish contain ${label.toLowerCase()}? Can it be made without it, with clean utensils and a clean pan?`
    );
    const hidden = matches.find(
      (m) =>
        m.allergen === allergen &&
        m.note &&
        !m.note.startsWith("The model flagged") &&
        (m.source === "cuisine" || Boolean(m.note))
    );
    if (hidden) {
      questions.push(`Is ${hidden.term} used in the sauce, stock or marinade?`);
    }
  }

  // Cuisine priors are a prompt to look further, not evidence about this dish.
  // Attaching generic questions (pad thai, curry paste) to every dish is noise,
  // so they are only used when nothing more specific was found.
  if (questions.length === 0 && cuisine) {
    for (const q of cuisine.askAbout) {
      if (questions.length >= 4) break;
      if (!questions.includes(q)) questions.push(q);
    }
  }

  if (questions.length === 0 && allergens.length > 0) {
    questions.push(
      `I am allergic to ${allergens.map((a) => allergenLabel(a.id).toLowerCase()).join(", ")}. Which dishes can be prepared without cross-contact?`
    );
  }

  return [...new Set(questions)].slice(0, 4);
}

export function summarise(dishes: DishAnalysis[]): RiskSummary {
  return dishes.reduce<RiskSummary>(
    (acc, dish) => {
      acc[dish.risk] += 1;
      return acc;
    },
    { avoid: 0, high: 0, caution: 0, low: 0, unknown: 0 }
  );
}

export function analyseMenu(input: {
  ai: AIMenuResult;
  allergens: UserAllergen[];
  cuisineId: string;
}): DishAnalysis[] {
  const seen = new Set<string>();
  const dishes: DishAnalysis[] = [];

  for (const dish of (input.ai.dishes ?? []).slice(0, MAX_DISHES)) {
    if (!dish || typeof dish.name !== "string") continue;
    const name = dish.name.trim();
    // A name made only of punctuation or symbols is not a dish.
    if (!name || !/[\p{L}\p{N}]/u.test(name)) continue;
    const key = `${normalizeText(name)}|${normalizeText(dish.description ?? "")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    dishes.push(analyseDish({ dish: { ...dish, name }, allergens: input.allergens, cuisineId: input.cuisineId }));
  }

  const order: Record<RiskLevel, number> = {
    avoid: 0,
    high: 1,
    caution: 2,
    unknown: 3,
    low: 4
  };
  return dishes.sort(
    (a, b) =>
      order[a.risk] - order[b.risk] ||
      b.riskScore - a.riskScore ||
      a.name.localeCompare(b.name)
  );
}

export function riskLabel(risk: RiskLevel): string {
  switch (risk) {
    case "avoid":
      return "Avoid";
    case "high":
      return "High risk";
    case "caution":
      return "Ask first";
    case "low":
      return "No flag found";
    default:
      return "Not enough info";
  }
}

export function riskExplanation(risk: RiskLevel): string {
  switch (risk) {
    case "avoid":
      return "A matching allergen or strong model signal was found. Do not order without speaking to the kitchen.";
    case "high":
      return "A likely allergen or high-risk preparation was found. Treat as unsafe unless the kitchen confirms otherwise.";
    case "caution":
      return "Something needs checking — a hidden ingredient, a shared preparation, or an uncertain description.";
    case "low":
      return "No allergen term was found. This is not a guarantee: confirm ingredients, sauces and cross-contact.";
    default:
      return "The menu does not describe this dish well enough to judge. Ask the kitchen before ordering.";
  }
}

/** Severity-weighted headline used on result screens. */
export function headline(summary: RiskSummary, dishCount: number): string {
  if (summary.avoid > 0) {
    return `${summary.avoid} dish${summary.avoid === 1 ? "" : "es"} to avoid`;
  }
  if (summary.high > 0) {
    return `${summary.high} high-risk dish${summary.high === 1 ? "" : "es"}`;
  }
  if (summary.caution > 0) {
    return `${summary.caution} dish${summary.caution === 1 ? "" : "es"} to check`;
  }
  if (summary.unknown > 0) {
    return `${summary.unknown} dish${summary.unknown === 1 ? "" : "es"} need more detail`;
  }
  return `No flags across ${dishCount} dishes`;
}

export function severityLabel(severity: Severity): string {
  return SEVERITY_BY_ID[severity]?.label ?? severity;
}

export function allergenExamples(id: AllergenId): string {
  return ALLERGEN_BY_ID[id]?.examples ?? "";
}

function slug(value: string): string {
  return normalizeText(value).replace(/\s+/g, "-").slice(0, 32) || "dish";
}

function hashId(value: string): string {
  let hash = 5381;
  for (let index = 0; index < value.length; index += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}
