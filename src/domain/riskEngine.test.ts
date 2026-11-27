import { describe, expect, it } from "vitest";
import {
  analyseDish,
  analyseMenu,
  containsTerm,
  headline,
  normalizeText,
  summarise
} from "./riskEngine";
import type { AIDish, UserAllergen } from "./types";

function dish(partial: Partial<AIDish>): AIDish {
  return {
    name: partial.name ?? "Test dish",
    section: partial.section,
    description: partial.description ?? "",
    ingredients: partial.ingredients ?? [],
    allergenFlags: partial.allergenFlags ?? [],
    hiddenRisks: partial.hiddenRisks ?? [],
    confidence: partial.confidence ?? 0.7,
    note: partial.note
  };
}

const peanut: UserAllergen[] = [{ id: "peanut", severity: "anaphylaxis" }];
const milk: UserAllergen[] = [{ id: "milk", severity: "moderate" }];

describe("normalizeText", () => {
  it("strips accents and punctuation", () => {
    expect(normalizeText("Sésame & SOJA!")).toBe("sesame soja");
  });

  it("keeps CJK characters so menu text can be matched", () => {
    expect(normalizeText("魚醤と豆腐")).toBe("魚醤と豆腐");
  });
});

describe("containsTerm", () => {
  it("matches whole words only in Latin scripts", () => {
    expect(containsTerm("coconut milk and lime", "milk")).toBe(true);
    expect(containsTerm("milkfish soup", "milk")).toBe(false);
  });

  it("uses substring matching for scripts without spaces", () => {
    expect(containsTerm("花生酱", "花生")).toBe(true);
    expect(containsTerm("お好み焼き", "お好み焼き")).toBe(true);
  });
});

describe("analyseDish — deterministic floor", () => {
  it("marks a named peanut dish as avoid for an epinephrine allergy", () => {
    const result = analyseDish({
      dish: dish({ name: "Kung Pao Chicken", description: "chicken, peanuts, dried chilli" }),
      allergens: peanut,
      cuisineId: "other"
    });
    expect(result.risk).toBe("avoid");
    expect(result.matched.some((match) => match.allergen === "peanut")).toBe(true);
    expect(result.questions.length).toBeGreaterThan(0);
  });

  it("never lets a model downgrade a lexicon match", () => {
    const result = analyseDish({
      dish: dish({
        name: "Satay",
        description: "grilled chicken skewers, peanut sauce",
        allergenFlags: [{ allergen: "peanut", likelihood: "unlikely", evidence: "chef says no" }]
      }),
      allergens: peanut,
      cuisineId: "other"
    });
    expect(result.risk).toBe("avoid");
  });

  it("ignores non-dairy creams instead of raising a false alarm", () => {
    const result = analyseDish({
      dish: dish({
        name: "Gaeng Keow Wan",
        description: "green curry with coconut cream, basil and lime leaf"
      }),
      allergens: milk,
      cuisineId: "thai"
    });
    expect(result.matched.some((match) => match.allergen === "milk")).toBe(false);
  });

  it("does not treat peanut butter as dairy", () => {
    const result = analyseDish({
      dish: dish({ name: "Peanut butter noodles", description: "peanut butter, rice noodles" }),
      allergens: milk,
      cuisineId: "other"
    });
    expect(result.matched.some((match) => match.allergen === "milk")).toBe(false);
  });

  it("flags hidden fish sauce in a Thai curry through cuisine priors", () => {
    const result = analyseDish({
      dish: dish({
        name: "Green curry",
        description: "chicken, aubergine, coconut milk and Thai basil"
      }),
      allergens: [{ id: "fish", severity: "moderate" }],
      cuisineId: "thai"
    });
    expect(result.matched.some((match) => match.source === "cuisine" && match.allergen === "fish")).toBe(
      true
    );
    expect(["high", "avoid"]).toContain(result.risk);
    expect(result.hiddenRisks.length).toBeGreaterThan(0);
  });

  it("lets a model raise risk on a dish the lexicon misses", () => {
    const result = analyseDish({
      dish: dish({
        name: "House special",
        description: "slow-cooked, served with steamed rice",
        allergenFlags: [{ allergen: "sesame", likelihood: "possible", evidence: "finishing oil" }]
      }),
      allergens: [{ id: "sesame", severity: "moderate" }],
      cuisineId: "other"
    });
    expect(result.risk).toBe("high");
  });

  it("keeps an under-described dish as unknown rather than low", () => {
    const result = analyseDish({
      dish: dish({ name: "Chef's choice", description: "" }),
      allergens: peanut,
      cuisineId: "other"
    });
    expect(result.risk).toBe("unknown");
  });

  it("returns low only when there is enough description and no match", () => {
    const result = analyseDish({
      dish: dish({
        name: "Grilled chicken",
        description: "plain grilled chicken breast with steamed jasmine rice"
      }),
      allergens: peanut,
      cuisineId: "other"
    });
    expect(result.risk).toBe("low");
    expect(result.matched).toHaveLength(0);
  });

  it("matches Japanese script in a menu description", () => {
    const result = analyseDish({
      dish: dish({ name: "焼き魚", description: "魚醤で味付け" }),
      allergens: [{ id: "fish", severity: "moderate" }],
      cuisineId: "japanese"
    });
    expect(result.matched.some((match) => match.allergen === "fish")).toBe(true);
  });
});

describe("summarise and headline", () => {
  const dishes = analyseMenu({
    ai: {
      dishes: [
        dish({ name: "Peanut noodles", description: "wheat noodles, peanut sauce, sesame" }),
        dish({ name: "Plain rice", description: "steamed jasmine rice with no added oil" }),
        dish({ name: "Mystery soup", description: "" })
      ],
      menuLanguage: "English",
      cuisine: "Test",
      notes: []
    },
    allergens: peanut,
    cuisineId: "other"
  });

  it("sorts the riskiest dish first", () => {
    expect(dishes[0].risk).toBe("avoid");
  });

  it("counts every dish exactly once", () => {
    const summary = summarise(dishes);
    const total = summary.avoid + summary.high + summary.caution + summary.low + summary.unknown;
    expect(total).toBe(dishes.length);
  });

  it("writes a headline that leads with avoid", () => {
    expect(headline({ avoid: 2, high: 1, caution: 0, low: 3, unknown: 0 }, 6)).toBe("2 dishes to avoid");
  });

  it("falls back to a reassuring headline when nothing is flagged", () => {
    expect(headline({ avoid: 0, high: 0, caution: 0, low: 4, unknown: 0 }, 4)).toBe(
      "No flags across 4 dishes"
    );
  });
});
