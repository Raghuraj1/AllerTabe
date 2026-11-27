import { getGenerativeModel, InferenceMode, type SchemaRequest } from "firebase/ai";
import type { RoutingPlan } from "../core/router";
import type {
  AIEnvelope,
  AIMenuResult,
  DeviceAvailability,
  InferenceModeName,
  InferenceSource,
  TripPlan,
  UserAllergen,
  WaiterCard
} from "../domain/types";
import { firebaseWarnings, getFirebase, isDemoMode } from "./firebase";
import {
  buildDishQuestionPrompt,
  buildMenuPrompt,
  buildTripPrompt,
  buildWaiterCardPrompt,
  menuSystemPrompt
} from "./prompts";
import { MENU_SCHEMA, TRIP_SCHEMA, WAITER_CARD_SCHEMA } from "./schemas";
import { mockDishAnswer, mockMenuAnalysis, mockTripPlan, mockWaiterCard } from "./mock";

const MODE: Record<InferenceModeName, InferenceMode> = {
  prefer_on_device: InferenceMode.PREFER_ON_DEVICE,
  prefer_in_cloud: InferenceMode.PREFER_IN_CLOUD,
  only_on_device: InferenceMode.ONLY_ON_DEVICE,
  only_in_cloud: InferenceMode.ONLY_IN_CLOUD
};

const DEVICE_MODEL_LABEL = "Gemini Nano (Chrome built-in)";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms))
  ]);
}

function parseJson<T>(raw: string): T {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    }
    throw new Error("The model did not return valid JSON.");
  }
}

function normaliseSource(value: unknown): InferenceSource {
  const raw = String(value ?? "").toUpperCase();
  if (raw.includes("DEVICE")) return "ON_DEVICE";
  if (raw.includes("CLOUD")) return "IN_CLOUD";
  // If the SDK cannot tell us, assume the request left the device.
  return "IN_CLOUD";
}

interface LanguageModelLike {
  availability(): Promise<string>;
}

/**
 * Chrome's built-in Prompt API. Firebase AI Logic wraps it, but the raw global
 * is the only cheap way to know whether the model is present before we prompt
 * the user about a multi-gigabyte download.
 */
function languageModelApi(): LanguageModelLike | undefined {
  return (globalThis as unknown as { LanguageModel?: LanguageModelLike }).LanguageModel;
}

export async function readDeviceAvailability(): Promise<DeviceAvailability> {
  if (typeof navigator === "undefined") return "unavailable";
  const lm = languageModelApi();
  if (!lm || typeof lm.availability !== "function") return "unavailable";
  try {
    const value = await lm.availability();
    if (value === "available" || value === "downloadable" || value === "downloading" || value === "unavailable") {
      return value;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

export async function warmDeviceModel(onProgress?: (fraction: number) => void): Promise<void> {
  const bundle = getFirebase();
  if (!bundle) throw new Error("Demo mode has no on-device model.");
  const model = getGenerativeModel(bundle.ai, {
    mode: MODE.prefer_on_device,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }]
      }
    }
  });
  await withTimeout(
    model.initializeDeviceModel((value) => onProgress?.(value)),
    180_000,
    "On-device model download"
  );
}

interface RawCall {
  text: string;
  source: InferenceSource;
  model: string;
  latencyMs: number;
}

async function callModel(input: {
  plan: RoutingPlan;
  prompt: string;
  image?: { data: string; mimeType: string };
  schema: SchemaRequest;
  cloudModel: string;
  timeoutMs?: number;
  onDownload?: (fraction: number) => void;
  modeOverride?: InferenceModeName;
}): Promise<RawCall> {
  const bundle = getFirebase();
  if (!bundle) throw new Error("Firebase is not configured.");

  const modeName = input.modeOverride ?? input.plan.mode;
  const model = getGenerativeModel(bundle.ai, {
    mode: MODE[modeName],
    inCloudParams: {
      model: input.cloudModel,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: input.schema,
        temperature: 0.2,
        maxOutputTokens: 2400
      }
    },
    onDeviceParams: {
      promptOptions: { responseConstraint: input.schema }
    }
  });

  if (input.plan.initDevice && modeName !== "only_in_cloud") {
    // Do not block PREFER_* modes on a multi-minute model download: the SDK
    // falls back to cloud while the download continues in the background.
    const init = model.initializeDeviceModel((value) => input.onDownload?.(value));
    if (modeName === "only_on_device") {
      await withTimeout(init, 90_000, "On-device model download");
    } else {
      void init.catch(() => undefined);
    }
  }

  const started = performance.now();
  const parts = input.image
    ? [input.prompt, { type: "inlineData" as const, inlineData: { data: input.image.data, mimeType: input.image.mimeType } }]
    : input.prompt;

  const result = await withTimeout(
    model.generateContent(parts),
    input.timeoutMs ?? (modeName.includes("cloud") ? 45_000 : 60_000),
    "Model inference"
  );

  const source = normaliseSource(result.response.inferenceSource);
  return {
    text: result.response.text(),
    source,
    model: source === "ON_DEVICE" ? DEVICE_MODEL_LABEL : input.cloudModel,
    latencyMs: Math.round(performance.now() - started)
  };
}

function splitChunks(text: string, size: number, maxChunks = 3): string[] {
  if (text.length <= size) return [text];
  const chunks: string[] = [];
  let current = "";
  for (const line of text.split(/\r?\n/)) {
    if (current.length + line.length + 1 > size && current) {
      chunks.push(current);
      current = "";
    }
    current += `${line}\n`;
    if (chunks.length >= maxChunks - 1) break;
  }
  if (current.trim()) chunks.push(current);
  return chunks.slice(0, maxChunks);
}

export async function analyseMenu(input: {
  text: string;
  image?: { data: string; mimeType: string };
  cuisineId: string;
  cuisineLabel: string;
  menuLanguage?: string;
  allergens: UserAllergen[];
  otherAvoid: string;
  plan: RoutingPlan;
  cloudModel: string;
  online: boolean;
  onDownload?: (fraction: number) => void;
}): Promise<AIEnvelope<AIMenuResult> & { inputKind: "image" | "text" }> {
  const inputKind: "image" | "text" = input.image ? "image" : "text";

  if (isDemoMode) {
    const started = performance.now();
    await sleep(550 + Math.min(1100, input.text.length / 12));
    return {
      data: mockMenuAnalysis({
        text: input.text,
        cuisineId: input.cuisineId,
        allergens: input.allergens,
        menuLanguage: input.menuLanguage
      }),
      source: "DEMO",
      latencyMs: Math.round(performance.now() - started),
      model: "allertable-demo-engine",
      warnings: [
        "Demo engine: no model call was made. Add Firebase configuration to run this request through Firebase AI Logic."
      ],
      inputKind
    };
  }

  const system = menuSystemPrompt(input.allergens, input.otherAvoid);
  const chunks = input.plan.chunk ? splitChunks(input.text, 5200) : [input.text];
  const warnings: string[] = [...firebaseWarnings()];
  const started = performance.now();
  let source: InferenceSource = "IN_CLOUD";
  let model = input.cloudModel;
  const merged: AIMenuResult = {
    dishes: [],
    menuLanguage: input.menuLanguage ?? "Unknown",
    cuisine: input.cuisineLabel,
    notes: []
  };

  try {
    for (let index = 0; index < chunks.length; index += 1) {
      const chunkPrompt = buildMenuPrompt({
        menuText: chunks[index],
        cuisineLabel: input.cuisineLabel,
        menuLanguage: input.menuLanguage,
        allergens: input.allergens,
        otherAvoid: input.otherAvoid
      });
      const prompt = `${system}\n\n${chunkPrompt}`;
      const call = await callModel({
        plan: index === 0 ? input.plan : { ...input.plan, mode: "prefer_in_cloud", initDevice: false },
        prompt,
        image: index === 0 ? input.image : undefined,
        schema: MENU_SCHEMA,
        cloudModel: input.cloudModel,
        onDownload: input.onDownload,
        modeOverride: index === 0 ? undefined : "prefer_in_cloud"
      });
      const parsed = parseJson<AIMenuResult>(call.text);
      if (!parsed.dishes || !Array.isArray(parsed.dishes)) {
        throw new Error("The model returned no dish list.");
      }
      merged.dishes.push(...parsed.dishes);
      merged.notes.push(...(parsed.notes ?? []));
      source = call.source;
      model = call.model;
    }

    if (merged.dishes.length === 0) throw new Error("No dishes were found in that menu.");

    if (source === "IN_CLOUD" && input.plan.mode.includes("on_device")) {
      warnings.push("The on-device model was not ready, so the SDK used its cloud fallback.");
    }
    if (chunks.length > 1) {
      warnings.push(`Long menu split into ${chunks.length} cloud requests to stay inside the context window.`);
    }

    return {
      data: merged,
      source,
      latencyMs: Math.round(performance.now() - started),
      model,
      warnings,
      inputKind
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    // PREFER_ON_DEVICE can fail for image or schema reasons. Retry once, cloud only,
    // before degrading to the local demo engine.
    if (input.online && input.plan.mode !== "only_in_cloud" && input.plan.mode !== "only_on_device") {
      try {
        const call = await callModel({
          plan: { ...input.plan, mode: "only_in_cloud", initDevice: false },
          prompt: `${system}\n\n${buildMenuPrompt({
            menuText: input.text.slice(0, 5200),
            cuisineLabel: input.cuisineLabel,
            menuLanguage: input.menuLanguage,
            allergens: input.allergens,
            otherAvoid: input.otherAvoid
          })}`,
          image: input.image,
          schema: MENU_SCHEMA,
          cloudModel: input.cloudModel,
          modeOverride: "only_in_cloud"
        });
        const parsed = parseJson<AIMenuResult>(call.text);
        return {
          data: parsed,
          source: call.source,
          latencyMs: Math.round(performance.now() - started),
          model: call.model,
          warnings: [...warnings, `First attempt failed (${message}); retried with the cloud model.`],
          inputKind
        };
      } catch (retryError) {
        const retryMessage = retryError instanceof Error ? retryError.message : String(retryError);
        return demoFallback(input, inputKind, [
          ...warnings,
          `Live inference failed (${message}). Cloud retry failed (${retryMessage}).`
        ]);
      }
    }

    return demoFallback(input, inputKind, [...warnings, `Live inference failed (${message}).`]);
  }
}

function demoFallback(
  input: {
    text: string;
    cuisineId: string;
    menuLanguage?: string;
    allergens: UserAllergen[];
  },
  inputKind: "image" | "text",
  warnings: string[]
): AIEnvelope<AIMenuResult> & { inputKind: "image" | "text" } {
  return {
    data: mockMenuAnalysis({
      text: input.text,
      cuisineId: input.cuisineId,
      allergens: input.allergens,
      menuLanguage: input.menuLanguage
    }),
    source: "RULES",
    latencyMs: 0,
    model: "allertable-local-rules",
    warnings: [
      ...warnings,
      "Showing a local rules-based analysis so you can still read the menu. This is not a model result."
    ],
    inputKind
  };
}

export async function generateWaiterCard(input: {
  language: string;
  languageLabel: string;
  allergens: UserAllergen[];
  otherAvoid: string;
  severity: "anaphylaxis" | "moderate" | "avoidance" | "preference";
  destination?: string;
  plan: RoutingPlan;
  cloudModel: string;
}): Promise<AIEnvelope<WaiterCard>> {
  if (isDemoMode) {
    await sleep(700);
    return {
      data: mockWaiterCard({ language: input.language, allergens: input.allergens }),
      source: "DEMO",
      latencyMs: 700,
      model: "allertable-demo-engine",
      warnings: ["Demo engine: a pre-written card was used. Add Firebase configuration for live translation."]
    };
  }

  try {
    const call = await callModel({
      plan: input.plan,
      prompt: buildWaiterCardPrompt({
        languageLabel: input.languageLabel,
        allergens: input.allergens,
        otherAvoid: input.otherAvoid,
        severity: input.severity,
        destination: input.destination
      }),
      schema: WAITER_CARD_SCHEMA,
      cloudModel: input.cloudModel
    });
    const parsed = parseJson<{ title: string; lines: string[]; english: string[] }>(call.text);
    return {
      data: {
        language: input.language,
        languageLabel: input.languageLabel,
        title: parsed.title || "Allergy card",
        lines: parsed.lines ?? [],
        english: parsed.english ?? []
      },
      source: call.source,
      latencyMs: call.latencyMs,
      model: call.model,
      warnings: call.source === "ON_DEVICE" ? ["This card was generated on-device. Check the translation with a fluent speaker if you can."] : []
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      data: mockWaiterCard({ language: input.language, allergens: input.allergens }),
      source: "RULES",
      latencyMs: 0,
      model: "allertable-local-rules",
      warnings: [`Live translation failed (${message}). A local template card is shown instead.`]
    };
  }
}

export async function generateTripPlan(input: {
  destination: string;
  days: number;
  cuisineId: string;
  cuisineLabel: string;
  languageLabel: string;
  allergens: UserAllergen[];
  otherAvoid: string;
  plan: RoutingPlan;
  cloudModel: string;
}): Promise<AIEnvelope<TripPlan>> {
  if (isDemoMode) {
    await sleep(900);
    return {
      data: mockTripPlan({
        destination: input.destination,
        days: input.days,
        cuisineId: input.cuisineId,
        allergens: input.allergens
      }),
      source: "DEMO",
      latencyMs: 900,
      model: "allertable-demo-engine",
      warnings: ["Demo engine: an illustrative trip plan was generated locally."]
    };
  }

  try {
    const call = await callModel({
      plan: input.plan,
      prompt: buildTripPrompt({
        destination: input.destination,
        days: input.days,
        cuisineLabel: input.cuisineLabel,
        allergens: input.allergens,
        otherAvoid: input.otherAvoid,
        languageLabel: input.languageLabel
      }),
      schema: TRIP_SCHEMA,
      cloudModel: input.cloudModel
    });
    const parsed = parseJson<Omit<TripPlan, "destination">>(call.text);
    return {
      data: { destination: input.destination, ...parsed },
      source: call.source,
      latencyMs: call.latencyMs,
      model: call.model,
      warnings: []
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      data: mockTripPlan({
        destination: input.destination,
        days: input.days,
        cuisineId: input.cuisineId,
        allergens: input.allergens
      }),
      source: "RULES",
      latencyMs: 0,
      model: "allertable-local-rules",
      warnings: [`Live trip planning failed (${message}). A local plan is shown instead.`]
    };
  }
}

export async function askAboutDish(input: {
  dishName: string;
  dishDescription: string;
  question: string;
  cuisineLabel: string;
  allergens: UserAllergen[];
  otherAvoid: string;
  plan: RoutingPlan;
  cloudModel: string;
}): Promise<AIEnvelope<string>> {
  if (isDemoMode) {
    await sleep(500);
    return {
      data: mockDishAnswer({
        dishName: input.dishName,
        question: input.question,
        allergens: input.allergens
      }),
      source: "DEMO",
      latencyMs: 500,
      model: "allertable-demo-engine",
      warnings: ["Demo engine: a local answer was used."]
    };
  }

  const bundle = getFirebase();
  if (!bundle) throw new Error("Firebase is not configured.");
  try {
    const model = getGenerativeModel(bundle.ai, {
      mode: MODE[input.plan.mode],
      inCloudParams: {
        model: input.cloudModel,
        generationConfig: { temperature: 0.3, maxOutputTokens: 400 }
      }
    });
    const result = await withTimeout(
      model.generateContent(
        buildDishQuestionPrompt({
          dishName: input.dishName,
          dishDescription: input.dishDescription,
          cuisineLabel: input.cuisineLabel,
          question: input.question,
          allergens: input.allergens,
          otherAvoid: input.otherAvoid
        })
      ),
      40_000,
      "Dish question"
    );
    return {
      data: result.response.text(),
      source: normaliseSource(result.response.inferenceSource),
      latencyMs: 0,
      model: input.cloudModel,
      warnings: []
    };
  } catch (error) {
    return {
      data: mockDishAnswer({
        dishName: input.dishName,
        question: input.question,
        allergens: input.allergens
      }),
      source: "RULES",
      latencyMs: 0,
      model: "allertable-local-rules",
      warnings: [`Live answer failed (${error instanceof Error ? error.message : String(error)}).`]
    };
  }
}
