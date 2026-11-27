import type { AllergenId, Severity } from "./types";

export interface AllergenMeta {
  id: AllergenId;
  label: string;
  short: string;
  emoji: string;
  examples: string;
  tint: string;
}

/** The 14 allergens that must be declared in the EU, and the 9 US majors are a subset. */
export const ALLERGENS: AllergenMeta[] = [
  {
    id: "peanut",
    label: "Peanut",
    short: "Peanut",
    emoji: "🥜",
    examples: "groundnut, satay, arachis oil, kacang",
    tint: "#b45309"
  },
  {
    id: "tree_nut",
    label: "Tree nuts",
    short: "Tree nuts",
    emoji: "🌰",
    examples: "almond, cashew, walnut, pistachio, pine nut, praline",
    tint: "#92400e"
  },
  {
    id: "milk",
    label: "Milk & dairy",
    short: "Milk",
    emoji: "🥛",
    examples: "butter, ghee, cream, cheese, whey, casein, paneer",
    tint: "#1d4ed8"
  },
  {
    id: "egg",
    label: "Egg",
    short: "Egg",
    emoji: "🥚",
    examples: "mayonnaise, aioli, meringue, fresh pasta, tempura",
    tint: "#a16207"
  },
  {
    id: "wheat",
    label: "Wheat & gluten",
    short: "Wheat",
    emoji: "🌾",
    examples: "flour, bread, pasta, noodles, panko, soy sauce, semolina",
    tint: "#854d0e"
  },
  {
    id: "soy",
    label: "Soy",
    short: "Soy",
    emoji: "🫘",
    examples: "tofu, edamame, miso, soy sauce, tempeh, hoisin",
    tint: "#4d7c0f"
  },
  {
    id: "fish",
    label: "Fish",
    short: "Fish",
    emoji: "🐟",
    examples: "fish sauce, dashi, anchovy, bonito, Worcestershire",
    tint: "#0e7490"
  },
  {
    id: "shellfish",
    label: "Crustacean shellfish",
    short: "Shellfish",
    emoji: "🦐",
    examples: "shrimp, prawn, crab, lobster, shrimp paste, belacan",
    tint: "#be123c"
  },
  {
    id: "sesame",
    label: "Sesame",
    short: "Sesame",
    emoji: "🫓",
    examples: "tahini, halva, gomasio, sesame oil, benne",
    tint: "#a16207"
  },
  {
    id: "mustard",
    label: "Mustard",
    short: "Mustard",
    emoji: "🌭",
    examples: "Dijon, mustard seeds, mustard oil, some sauces",
    tint: "#ca8a04"
  },
  {
    id: "celery",
    label: "Celery",
    short: "Celery",
    emoji: "🥬",
    examples: "celeriac, celery salt, stocks, some salads",
    tint: "#15803d"
  },
  {
    id: "lupin",
    label: "Lupin",
    short: "Lupin",
    emoji: "🌼",
    examples: "lupin flour, lupini beans, some gluten-free breads",
    tint: "#7c3aed"
  },
  {
    id: "sulphites",
    label: "Sulphites",
    short: "Sulphites",
    emoji: "🍷",
    examples: "wine, vinegar, dried fruit, metabisulphite",
    tint: "#9f1239"
  },
  {
    id: "mollusc",
    label: "Molluscs",
    short: "Molluscs",
    emoji: "🦪",
    examples: "oyster, mussel, squid, octopus, scallop, oyster sauce",
    tint: "#0f766e"
  }
];

export const ALLERGEN_BY_ID: Record<AllergenId, AllergenMeta> = Object.fromEntries(
  ALLERGENS.map((a) => [a.id, a])
) as Record<AllergenId, AllergenMeta>;

export const SEVERITIES: Array<{
  id: Severity;
  label: string;
  help: string;
  weight: number;
}> = [
  {
    id: "anaphylaxis",
    label: "Carry epinephrine",
    help: "I have had, or am at risk of, a severe reaction.",
    weight: 12
  },
  {
    id: "moderate",
    label: "Moderate reaction",
    help: "Hives, swelling or vomiting after eating it.",
    weight: 7
  },
  {
    id: "avoidance",
    label: "Strictly avoid",
    help: "I avoid it completely, even in small amounts.",
    weight: 4
  },
  {
    id: "preference",
    label: "Prefer to avoid",
    help: "I would rather not eat it, but it is not dangerous.",
    weight: 0
  }
];

export const SEVERITY_BY_ID = Object.fromEntries(
  SEVERITIES.map((s) => [s.id, s])
) as Record<Severity, (typeof SEVERITIES)[number]>;

export interface LanguageMeta {
  code: string;
  label: string;
  native: string;
  rtl?: boolean;
}

export const CARD_LANGUAGES: LanguageMeta[] = [
  { code: "en", label: "English", native: "English" },
  { code: "es", label: "Spanish", native: "Español" },
  { code: "fr", label: "French", native: "Français" },
  { code: "it", label: "Italian", native: "Italiano" },
  { code: "pt", label: "Portuguese", native: "Português" },
  { code: "de", label: "German", native: "Deutsch" },
  { code: "el", label: "Greek", native: "Ελληνικά" },
  { code: "th", label: "Thai", native: "ไทย" },
  { code: "ja", label: "Japanese", native: "日本語" },
  { code: "ko", label: "Korean", native: "한국어" },
  { code: "zh", label: "Chinese", native: "中文" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "ar", label: "Arabic", native: "العربية", rtl: true },
  { code: "tr", label: "Turkish", native: "Türkçe" },
  { code: "vi", label: "Vietnamese", native: "Tiếng Việt" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia" }
];

export const LANGUAGE_BY_CODE = Object.fromEntries(
  CARD_LANGUAGES.map((l) => [l.code, l])
) as Record<string, LanguageMeta>;

export function allergenLabel(id: AllergenId): string {
  return ALLERGEN_BY_ID[id]?.label ?? id;
}

export function formatAllergenList(ids: AllergenId[]): string {
  const labels = ids.map(allergenLabel);
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}
