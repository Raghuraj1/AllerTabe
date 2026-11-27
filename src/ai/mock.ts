import { ALLERGEN_BY_ID, allergenLabel, LANGUAGE_BY_CODE } from "../domain/allergens";
import { CUISINE_BY_ID } from "../domain/cuisines";
import { ALLERGEN_TERMS } from "../domain/lexicon";
import { containsTerm, normalizeText } from "../domain/riskEngine";
import type {
  AIDish,
  AIMenuResult,
  AllergenId,
  TripPlan,
  UserAllergen,
  WaiterCard
} from "../domain/types";

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function parseMenuHeuristic(text: string): AIDish[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let section: string | undefined;
  const dishes: AIDish[] = [];

  for (const line of lines) {
    const isHeader = /^[A-Z][A-Z\s&/]+$/.test(line) && line.length <= 48 && !line.includes("—");
    if (isHeader) {
      section = titleCase(line);
      continue;
    }
    if (line.length < 4) continue;

    const split = line.match(/^(.{2,80}?)\s*(?:—|–|\s-\s|:)\s*(.+)$/);
    const name = (split?.[1] ?? line).trim().replace(/[.:]$/, "");
    const description = (split?.[2] ?? "").trim();
    if (name.length < 3) continue;

    const ingredients = description
      .split(/[,;]|\band\b/gi)
      .map((s) => s.trim().replace(/\.$/, ""))
      .filter((s) => s.length >= 2 && s.length <= 48)
      .slice(0, 6);

    dishes.push({
      name: name.slice(0, 70),
      section,
      description: description.slice(0, 240),
      ingredients,
      allergenFlags: [],
      hiddenRisks: [],
      confidence: description ? 0.72 : 0.5
    });
  }

  return dishes.slice(0, 16);
}

function addFlags(dish: AIDish, allergens: UserAllergen[]): void {
  const haystack = normalizeText(`${dish.name} ${dish.description} ${dish.ingredients.join(" ")}`);
  for (const userAllergen of allergens) {
    const terms = ALLERGEN_TERMS[userAllergen.id] ?? [];
    const hit = terms.find((term) => containsTerm(haystack, term));
    if (hit) {
      dish.allergenFlags.push({
        allergen: userAllergen.id,
        likelihood: "contains",
        evidence: hit
      });
    }
  }
}

function addHiddenRisks(dish: AIDish, cuisineId: string, allergens: UserAllergen[]): void {
  const cuisine = CUISINE_BY_ID[cuisineId];
  if (!cuisine) return;
  const haystack = normalizeText(`${dish.name} ${dish.description}`);
  const user = new Set(allergens.map((a) => a.id));
  const notes: string[] = [];
  for (const hidden of cuisine.hidden) {
    if (!user.has(hidden.allergen)) continue;
    if (hidden.terms.some((term) => containsTerm(haystack, term))) {
      notes.push(hidden.note);
    }
  }
  if (/fried|tempura|fritter|crispy|karaage|churro/i.test(dish.name + dish.description)) {
    notes.push("Fried items often share a fryer with allergens.");
  }
  dish.hiddenRisks = [...new Set(notes)].slice(0, 2);
  dish.confidence = Math.min(0.92, dish.confidence + (notes.length ? 0.08 : 0));
}

export function mockMenuAnalysis(input: {
  text: string;
  cuisineId: string;
  allergens: UserAllergen[];
  menuLanguage?: string;
}): AIMenuResult {
  const cuisine = CUISINE_BY_ID[input.cuisineId] ?? CUISINE_BY_ID.other;
  const dishes = parseMenuHeuristic(input.text).map((dish) => {
    addFlags(dish, input.allergens);
    addHiddenRisks(dish, input.cuisineId, input.allergens);
    return dish;
  });

  return {
    dishes,
    menuLanguage: input.menuLanguage ?? "English",
    cuisine: cuisine.label,
    notes: [
      "Demo engine: deterministic extraction from the pasted text. No model call was made.",
      "Add Firebase configuration to run the same request through Firebase AI Logic."
    ]
  };
}

const ALLERGEN_LABELS: Record<string, Partial<Record<AllergenId, string>>> = {
  en: Object.fromEntries(Object.keys(ALLERGEN_BY_ID).map((id) => [id, allergenLabel(id as AllergenId)])),
  es: {
    peanut: "cacahuete",
    tree_nut: "frutos secos",
    milk: "leche",
    egg: "huevo",
    wheat: "trigo y gluten",
    soy: "soja",
    fish: "pescado",
    shellfish: "mariscos y crustáceos",
    sesame: "sésamo",
    mustard: "mostaza",
    celery: "apio",
    lupin: "altramuces",
    sulphites: "sulfitos",
    mollusc: "moluscos"
  },
  fr: {
    peanut: "arachide",
    tree_nut: "fruits à coque",
    milk: "lait",
    egg: "œuf",
    wheat: "blé et gluten",
    soy: "soja",
    fish: "poisson",
    shellfish: "crustacés",
    sesame: "sésame",
    mustard: "moutarde",
    celery: "céleri",
    lupin: "lupin",
    sulphites: "sulfites",
    mollusc: "mollusques"
  },
  it: {
    peanut: "arachidi",
    tree_nut: "frutta a guscio",
    milk: "latte",
    egg: "uova",
    wheat: "grano e glutine",
    soy: "soia",
    fish: "pesce",
    shellfish: "crostacei",
    sesame: "sesamo",
    mustard: "senape",
    celery: "sedano",
    lupin: "lupini",
    sulphites: "solfiti",
    mollusc: "molluschi"
  },
  de: {
    peanut: "Erdnuss",
    tree_nut: "Schalenfrüchte",
    milk: "Milch",
    egg: "Ei",
    wheat: "Weizen und Gluten",
    soy: "Soja",
    fish: "Fisch",
    shellfish: "Krebstiere",
    sesame: "Sesam",
    mustard: "Senf",
    celery: "Sellerie",
    lupin: "Lupine",
    sulphites: "Sulfite",
    mollusc: "Weichtiere"
  },
  pt: {
    peanut: "amendoim",
    tree_nut: "frutos de casca rija",
    milk: "leite",
    egg: "ovo",
    wheat: "trigo e glúten",
    soy: "soja",
    fish: "peixe",
    shellfish: "crustáceos",
    sesame: "sésamo",
    mustard: "mostarda",
    celery: "aipo",
    lupin: "tremoço",
    sulphites: "sulfitos",
    mollusc: "moluscos"
  },
  th: {
    peanut: "ถั่วลิสง",
    tree_nut: "ถั่วเปลือกแข็ง",
    milk: "นม",
    egg: "ไข่",
    wheat: "ข้าวสาลีและกลูเตน",
    soy: "ถั่วเหลือง",
    fish: "ปลา",
    shellfish: "สัตว์น้ำเปลือกแข็ง",
    sesame: "งา",
    mustard: "มัสตาร์ด",
    celery: "ขึ้นฉ่าย",
    lupin: "ถั่วลูพิน",
    sulphites: "ซัลไฟต์",
    mollusc: "หอยและหมึก"
  },
  ja: {
    peanut: "ピーナッツ",
    tree_nut: "木の実",
    milk: "乳製品",
    egg: "卵",
    wheat: "小麦とグルテン",
    soy: "大豆",
    fish: "魚",
    shellfish: "甲殻類",
    sesame: "ごま",
    mustard: "マスタード",
    celery: "セロリ",
    lupin: "ルピナス",
    sulphites: "亜硫酸塩",
    mollusc: "軟体動物"
  }
};

function localAllergenList(allergens: UserAllergen[], language: string): string {
  const labels = ALLERGEN_LABELS[language] ?? ALLERGEN_LABELS.en;
  return allergens.map((a) => labels?.[a.id] ?? allergenLabel(a.id)).join(", ");
}

const TEMPLATES: Record<
  string,
  { title: string; lines: (list: string) => string[]; english: (list: string) => string[] }
> = {
  en: {
    title: "Allergy card · please read",
    lines: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  },
  es: {
    title: "Tarjeta de alergia · por favor lea",
    lines: (list) => [
      "Tengo una alergia alimentaria grave. Por favor, ayúdeme a pedir con seguridad.",
      `Debo evitar por completo: ${list}.`,
      "Por favor, consulte en la cocina: ¿están en la salsa, el caldo, el adobo o la freidora compartida?",
      "Por favor, use utensilios limpios, una sartén limpia y una superficie limpia para evitar el contacto cruzado.",
      "Gracias por ayudarme. Llevo medicación de emergencia."
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  },
  fr: {
    title: "Carte d'allergie · merci de lire",
    lines: (list) => [
      "J'ai une allergie alimentaire grave. Merci de m'aider à commander en toute sécurité.",
      `Je dois éviter totalement : ${list}.`,
      "Merci de vérifier en cuisine : sont-ils dans la sauce, le bouillon, la marinade ou la friteuse commune ?",
      "Merci d'utiliser des ustensiles propres, une poêle propre et une surface propre pour éviter les contacts croisés.",
      "Merci de votre aide. Je porte un traitement d'urgence."
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  },
  it: {
    title: "Scheda allergia · per favore leggere",
    lines: (list) => [
      "Ho una grave allergia alimentare. Per favore, aiutami a ordinare in sicurezza.",
      `Devo evitare completamente: ${list}.`,
      "Per favore, controlla in cucina: sono nella salsa, nel brodo, nella marinata o nella friggitrice condivisa?",
      "Per favore, usa utensili puliti, una padella pulita e una superficie pulita per evitare contaminazioni incrociate.",
      "Grazie per l'aiuto. Porto con me un farmaco di emergenza."
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  },
  th: {
    title: "บัตรแพ้อาหาร · กรุณาอ่าน",
    lines: (list) => [
      "ฉันมีอาการแพ้อาหารอย่างรุนแรง กรุณาช่วยฉันสั่งอาหารอย่างปลอดภัย",
      `ฉันต้องหลีกเลี่ยงอย่างเด็ดขาด: ${list}`,
      "กรุณาสอบถามในครัวว่า มีส่วนผสมเหล่านี้ในซอส น้ำซุป น้ำหมัก หรือน้ำมันทอดร่วมหรือไม่",
      "กรุณาใช้อุปกรณ์ กระทะ และพื้นผิวที่สะอาด เพื่อหลีกเลี่ยงการปนเปื้อนข้าม",
      "ขอบคุณที่ช่วยเหลือ ฉันมียารักษาเหตุฉุกเฉินติดตัว"
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  },
  ja: {
    title: "アレルギーカード・お読みください",
    lines: (list) => [
      "私は重度の食物アレルギーがあります。安全に注文できるよう助けてください。",
      `完全に避けなければならないもの：${list}`,
      "ソース、だし、漬けだれ、共用のフライヤーに含まれていないか、厨房に確認してください。",
      "交差汚染を避けるため、清潔な器具・鍋・調理台を使用してください。",
      "ご協力ありがとうございます。緊急用の薬を持っています。"
    ],
    english: (list) => [
      "I have a serious food allergy. Please help me order safely.",
      `I must completely avoid: ${list}.`,
      "Please check with the kitchen: are these in the sauce, stock, marinade or a shared fryer?",
      "Please use clean utensils, a clean pan and a clean surface to avoid cross-contact.",
      "Thank you for helping me. I carry emergency medication."
    ]
  }
};

export function mockWaiterCard(input: {
  language: string;
  allergens: UserAllergen[];
}): WaiterCard {
  const language = LANGUAGE_BY_CODE[input.language] ?? LANGUAGE_BY_CODE.en;
  const template = TEMPLATES[input.language];
  const list = localAllergenList(input.allergens, input.language);
  if (!template) {
    const english = TEMPLATES.en;
    return {
      language: input.language,
      languageLabel: `${language.label} (English preview)`,
      title: english.title,
      lines: english.lines(list),
      english: english.english(list)
    };
  }
  return {
    language: input.language,
    languageLabel: language.label,
    title: template.title,
    lines: template.lines(list),
    english: template.english(list)
  };
}

export function mockTripPlan(input: {
  destination: string;
  days: number;
  cuisineId: string;
  allergens: UserAllergen[];
}): TripPlan {
  const cuisine = CUISINE_BY_ID[input.cuisineId] ?? CUISINE_BY_ID.other;
  const avoid = cuisine.hidden
    .filter((h) => input.allergens.some((a) => a.id === h.allergen))
    .map((h) => h.note)
    .slice(0, 3);
  const list = input.allergens.map((a) => allergenLabel(a.id).toLowerCase()).join(", ");
  return {
    destination: input.destination,
    summary: `In ${input.destination}, the main risk is not the obvious dish but the base layer — sauces, stocks, marinades and shared fryers. Carry a translated card, order earlier in the day when kitchens are calmer, and confirm every dish with the kitchen.`,
    cuisineNotes: [
      {
        cuisine: cuisine.label,
        avoid: avoid.length ? avoid : ["Ask about sauces, stocks and shared fryers.", "Confirm garnishes and condiments.", "Avoid buffets and shared utensils."],
        safeBets: cuisine.safeBets.slice(0, 3)
      }
    ],
    phrases: [
      { text: "ฉันแพ้อาหารอย่างรุนแรง", pronunciation: "chan pae aa-haan yaang run-raeng", english: "I have a serious food allergy." },
      { text: "กรุณาไม่ใส่สิ่งนี้", pronunciation: "gra-oo-naa mai sai sing nee", english: "Please do not put this in my food." },
      { text: "มีถั่วหรืออาหารทะเลในจานนี้หรือไม่", pronunciation: "mee thua reu aa-haan tha-le nai jaan nee reu mai", english: "Does this dish contain nuts or seafood?" },
      { text: "กรุณาใช้กระทะสะอาด", pronunciation: "gra-oo-naa chai gra-tha sa-aat", english: "Please use a clean pan." }
    ],
    tips: [
      `Always show your card before ordering — it lists ${list}.`,
      "Eat at busier times when kitchens can handle a special request.",
      "Avoid buffets, shared fryers and pre-made sauces.",
      "Keep emergency medication with you and know the local emergency number."
    ]
  };
}

export function mockDishAnswer(input: {
  dishName: string;
  question: string;
  allergens: UserAllergen[];
}): string {
  const list = input.allergens.map((a) => allergenLabel(a.id).toLowerCase()).join(", ");
  return `Based on the menu description, treat ${input.dishName} as unverified. The dish may contain ${list} in its sauce, stock or marinade, and a shared kitchen can add cross-contact. Ask the kitchen to confirm each ingredient and to use a clean pan and utensils. For ${input.question.replace(/[?.]$/, "")}, get a direct yes or no from the chef — not the server's best guess.`;
}
