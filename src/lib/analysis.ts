import type { AppConfig } from "../ai/config";
import {
  analyseMenu as runMenuModel,
  askAboutDish,
  generateTripPlan,
  generateWaiterCard
} from "../ai/service";
import { planRoute, type RequestKind, type RoutingPlan } from "../core/router";
import { buildPrivacyReceipt } from "../domain/receipt";
import { analyseMenu as applyRules, summarise } from "../domain/riskEngine";
import type {
  AIEnvelope,
  DeviceAvailability,
  MenuAnalysis,
  Profile,
  TripPlan,
  WaiterCard
} from "../domain/types";
import type { InlineImage } from "./image";
import { newId } from "./format";

export function buildPlan(input: {
  kind: RequestKind;
  text: string;
  hasImage?: boolean;
  online: boolean;
  device: DeviceAvailability;
  profile: Profile;
  config: AppConfig;
}): RoutingPlan {
  return planRoute({
    kind: input.kind,
    textLength: input.text.length,
    hasImage: Boolean(input.hasImage),
    online: input.online,
    device: input.device,
    privacyMode: input.profile.privacyMode,
    maxOnDeviceChars: input.config.maxOnDeviceChars
  });
}

export interface MenuRunResult {
  analysis: MenuAnalysis;
  plan: RoutingPlan;
}

export async function runMenuAnalysis(input: {
  text: string;
  image?: InlineImage;
  title: string;
  cuisineId: string;
  cuisineLabel: string;
  inputKind: "image" | "text" | "sample";
  profile: Profile;
  device: DeviceAvailability;
  online: boolean;
  config: AppConfig;
  onDownload?: (fraction: number) => void;
}): Promise<MenuRunResult> {
  const plan = buildPlan({
    kind: input.image ? "menu_image" : "menu_text",
    text: input.text,
    hasImage: Boolean(input.image),
    online: input.online,
    device: input.device,
    profile: input.profile,
    config: input.config
  });

  const envelope = await runMenuModel({
    text: input.text || "Menu photo attached.",
    image: input.image ? { data: input.image.data, mimeType: input.image.mimeType } : undefined,
    cuisineId: input.cuisineId,
    cuisineLabel: input.cuisineLabel,
    menuLanguage: undefined,
    allergens: input.profile.allergens,
    otherAvoid: input.profile.otherAvoid,
    plan,
    cloudModel: input.config.cloudModel,
    online: input.online,
    onDownload: input.onDownload
  });

  const dishes = applyRules({
    ai: envelope.data,
    allergens: input.profile.allergens,
    cuisineId: input.cuisineId
  });

  const charsSent = input.image ? 0 : input.text.length;
  const receipt = buildPrivacyReceipt({
    source: envelope.source,
    inputKind: input.inputKind,
    charsSent
  });

  const warnings = [...envelope.warnings];
  if (input.profile.allergens.length === 0) {
    warnings.push("No allergens are selected in your profile, so nothing could be flagged.");
  }
  if (dishes.length === 0) {
    warnings.push("No dishes were recognised. Try a clearer photo, or paste the menu text.");
  }

  const analysis: MenuAnalysis = {
    id: newId("menu"),
    createdAt: Date.now(),
    title: input.title,
    cuisine: input.cuisineLabel,
    menuLanguage: envelope.data.menuLanguage || "Unknown",
    dishes,
    summary: summarise(dishes),
    source: envelope.source,
    mode: plan.mode,
    routeReason: plan.reason,
    latencyMs: envelope.latencyMs,
    charsSent,
    model: envelope.model,
    privacyReceipt: receipt,
    warnings,
    inputKind: input.inputKind
  };

  return { analysis, plan };
}

export async function runDishQuestion(input: {
  dishName: string;
  dishDescription: string;
  question: string;
  cuisineLabel: string;
  profile: Profile;
  device: DeviceAvailability;
  online: boolean;
  config: AppConfig;
}): Promise<AIEnvelope<string>> {
  const plan = buildPlan({
    kind: "dish_question",
    text: `${input.dishName} ${input.dishDescription} ${input.question}`,
    online: input.online,
    device: input.device,
    profile: input.profile,
    config: input.config
  });

  return askAboutDish({
    dishName: input.dishName,
    dishDescription: input.dishDescription,
    question: input.question,
    cuisineLabel: input.cuisineLabel,
    allergens: input.profile.allergens,
    otherAvoid: input.profile.otherAvoid,
    plan,
    cloudModel: input.config.cloudModel
  });
}

export async function runWaiterCard(input: {
  language: string;
  languageLabel: string;
  profile: Profile;
  device: DeviceAvailability;
  online: boolean;
  config: AppConfig;
  destination?: string;
}): Promise<AIEnvelope<WaiterCard> & { plan: RoutingPlan }> {
  const plan = buildPlan({
    kind: "waiter_card",
    text: `${input.profile.allergens.length} allergens, ${input.profile.otherAvoid}`,
    online: input.online,
    device: input.device,
    profile: input.profile,
    config: input.config
  });

  const envelope = await generateWaiterCard({
    language: input.language,
    languageLabel: input.languageLabel,
    allergens: input.profile.allergens,
    otherAvoid: input.profile.otherAvoid,
    severity: highestSeverity(input.profile),
    destination: input.destination,
    plan,
    cloudModel: input.config.cloudModel
  });

  return { ...envelope, plan };
}

export async function runTripPlan(input: {
  destination: string;
  days: number;
  cuisineId: string;
  cuisineLabel: string;
  languageLabel: string;
  profile: Profile;
  device: DeviceAvailability;
  online: boolean;
  config: AppConfig;
}): Promise<AIEnvelope<TripPlan> & { plan: RoutingPlan }> {
  const plan = buildPlan({
    kind: "trip_plan",
    text: `${input.destination} ${input.days} days ${input.cuisineId}`,
    online: input.online,
    device: input.device,
    profile: input.profile,
    config: input.config
  });

  const envelope = await generateTripPlan({
    destination: input.destination,
    days: input.days,
    cuisineId: input.cuisineId,
    cuisineLabel: input.cuisineLabel,
    languageLabel: input.languageLabel,
    allergens: input.profile.allergens,
    otherAvoid: input.profile.otherAvoid,
    plan,
    cloudModel: input.config.cloudModel
  });

  return { ...envelope, plan };
}

function highestSeverity(profile: Profile): "anaphylaxis" | "moderate" | "avoidance" | "preference" {
  const rank = { anaphylaxis: 4, moderate: 3, avoidance: 2, preference: 1 } as const;
  let worst: keyof typeof rank = "preference";
  for (const allergen of profile.allergens) {
    if (rank[allergen.severity] > rank[worst]) worst = allergen.severity;
  }
  return worst;
}
