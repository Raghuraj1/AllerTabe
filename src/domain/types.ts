export type AllergenId =
  | "peanut"
  | "tree_nut"
  | "milk"
  | "egg"
  | "wheat"
  | "soy"
  | "fish"
  | "shellfish"
  | "sesame"
  | "mustard"
  | "celery"
  | "lupin"
  | "sulphites"
  | "mollusc";

export type Severity = "anaphylaxis" | "moderate" | "avoidance" | "preference";

export interface UserAllergen {
  id: AllergenId;
  severity: Severity;
  note?: string;
}

export type PrivacyMode = "strict" | "balanced" | "cloud";

export interface Profile {
  id: string;
  displayName: string;
  allergens: UserAllergen[];
  otherAvoid: string;
  privacyMode: PrivacyMode;
  cardLanguages: string[];
  emergencyContact: { name: string; phone: string };
  onboardingComplete: boolean;
  createdAt: number;
  updatedAt: number;
}

export type InferenceModeName =
  | "prefer_on_device"
  | "prefer_in_cloud"
  | "only_on_device"
  | "only_in_cloud";

export type InferenceSource = "ON_DEVICE" | "IN_CLOUD" | "DEMO" | "RULES";

export type DeviceAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "unknown";

export type RiskLevel = "avoid" | "high" | "caution" | "low" | "unknown";

export type MatchSource = "name" | "description" | "ingredient" | "cuisine" | "ai";

export interface MatchedTerm {
  allergen: AllergenId;
  term: string;
  source: MatchSource;
  note?: string;
  /** How strongly the model asserted this match. Rule matches are "contains". */
  likelihood?: "contains" | "likely" | "possible";
}

export interface DishAnalysis {
  id: string;
  name: string;
  section?: string;
  description: string;
  ingredients: string[];
  risk: RiskLevel;
  riskScore: number;
  matched: MatchedTerm[];
  hiddenRisks: string[];
  questions: string[];
  confidence: number;
  aiNote?: string;
}

export interface RiskSummary {
  avoid: number;
  high: number;
  caution: number;
  low: number;
  unknown: number;
}

export interface PrivacyReceipt {
  sent: string[];
  stayed: string[];
  redactions: number;
  charsSent: number;
  imagesSent: number;
}

export interface MenuAnalysis {
  id: string;
  createdAt: number;
  title: string;
  cuisine: string;
  menuLanguage: string;
  dishes: DishAnalysis[];
  summary: RiskSummary;
  source: InferenceSource;
  mode: InferenceModeName;
  routeReason: string;
  latencyMs: number;
  charsSent: number;
  model: string;
  privacyReceipt: PrivacyReceipt;
  warnings: string[];
  inputKind: "image" | "text" | "sample";
}

export interface SavedDish {
  id: string;
  name: string;
  cuisine: string;
  risk: RiskLevel;
  restaurant?: string;
  notes?: string;
  createdAt: number;
}

export interface Trip {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  cuisine: string;
  plan: TripPlan | null;
  offlineReady: boolean;
  updatedAt: number;
}

export interface TripPlan {
  destination: string;
  summary: string;
  cuisineNotes: Array<{ cuisine: string; avoid: string[]; safeBets: string[] }>;
  phrases: Array<{ language?: string; text: string; pronunciation: string; english: string }>;
  tips: string[];
}

export interface SharedCard {
  token: string;
  ownerUid?: string;
  language: string;
  languageLabel: string;
  title: string;
  lines: string[];
  allergens: string[];
  createdAt: number;
  expiresAt: number;
}

export interface WaiterCard {
  language: string;
  languageLabel: string;
  title: string;
  lines: string[];
  english: string[];
}

export interface AIMatchFlag {
  allergen: string;
  likelihood: "contains" | "likely" | "possible" | "unlikely";
  evidence: string;
}

export interface AIDish {
  name: string;
  section?: string;
  description: string;
  ingredients: string[];
  allergenFlags: AIMatchFlag[];
  hiddenRisks: string[];
  confidence: number;
  note?: string;
}

export interface AIMenuResult {
  dishes: AIDish[];
  menuLanguage: string;
  cuisine: string;
  notes: string[];
}

export interface AIEnvelope<T> {
  data: T;
  source: InferenceSource;
  latencyMs: number;
  model: string;
  warnings: string[];
  /** Characters that actually left the device. Absent means "not measured". */
  charsSent?: number;
}
