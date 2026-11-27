import type { SchemaRequest } from "firebase/ai";
import { ALLERGENS } from "../domain/allergens";

const allergenIds = ALLERGENS.map((a) => a.id);

/**
 * One schema, used for both:
 *  - cloud:  inCloudParams.generationConfig.responseSchema
 *  - device: onDeviceParams.promptOptions.responseConstraint
 */
export const MENU_SCHEMA: SchemaRequest = {
  type: "object",
  properties: {
    dishes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          section: { type: "string" },
          description: { type: "string" },
          ingredients: { type: "array", items: { type: "string" } },
          allergenFlags: {
            type: "array",
            items: {
              type: "object",
              properties: {
                allergen: { type: "string", enum: allergenIds },
                likelihood: {
                  type: "string",
                  enum: ["contains", "likely", "possible", "unlikely"]
                },
                evidence: { type: "string" }
              },
              required: ["allergen", "likelihood", "evidence"]
            }
          },
          hiddenRisks: { type: "array", items: { type: "string" } },
          confidence: { type: "number" },
          note: { type: "string" }
        },
        required: ["name", "description", "ingredients", "allergenFlags", "hiddenRisks", "confidence"]
      }
    },
    menuLanguage: { type: "string" },
    cuisine: { type: "string" },
    notes: { type: "array", items: { type: "string" } }
  },
  required: ["dishes", "menuLanguage", "cuisine", "notes"]
};

export const WAITER_CARD_SCHEMA: SchemaRequest = {
  type: "object",
  properties: {
    title: { type: "string" },
    lines: { type: "array", items: { type: "string" } },
    english: { type: "array", items: { type: "string" } }
  },
  required: ["title", "lines", "english"]
};

export const TRIP_SCHEMA: SchemaRequest = {
  type: "object",
  properties: {
    summary: { type: "string" },
    cuisineNotes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          cuisine: { type: "string" },
          avoid: { type: "array", items: { type: "string" } },
          safeBets: { type: "array", items: { type: "string" } }
        },
        required: ["cuisine", "avoid", "safeBets"]
      }
    },
    phrases: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          pronunciation: { type: "string" },
          english: { type: "string" }
        },
        required: ["text", "pronunciation", "english"]
      }
    },
    tips: { type: "array", items: { type: "string" } }
  },
  required: ["summary", "cuisineNotes", "phrases", "tips"]
};
