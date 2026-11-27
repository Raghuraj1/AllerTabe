import type { AllergenId } from "./types";

export interface CuisinePrior {
  id: string;
  label: string;
  emoji: string;
  languages: string[];
  hidden: Array<{ allergen: AllergenId; terms: string[]; note: string }>;
  askAbout: string[];
  safeBets: string[];
  watchOut: string;
}

/**
 * Cuisine-aware priors. These are deterministic, reviewable food-safety notes —
 * not model output. They catch the ingredients that menus routinely leave out.
 */
export const CUISINES: CuisinePrior[] = [
  {
    id: "thai",
    label: "Thai",
    emoji: "🇹🇭",
    languages: ["th", "en"],
    watchOut: "Fish sauce, shrimp paste and peanuts hide in sauces, not just toppings.",
    hidden: [
      {
        allergen: "fish",
        terms: ["fish sauce", "nam pla", "pla ra", "nam prik", "pad thai", "som tam", "green curry", "red curry", "massaman"],
        note: "Fish sauce (nam pla) is the salt of Thai cooking and is in most curries, stir-fries and som tam."
      },
      {
        allergen: "shellfish",
        terms: ["shrimp paste", "kapi", "belacan", "som tam", "green curry", "red curry", "tom yum"],
        note: "Shrimp paste (kapi) is common in curry pastes and som tam dressing."
      },
      {
        allergen: "peanut",
        terms: ["peanut", "satay", "pad thai", "som tam", "massaman", "khao soi"],
        note: "Crushed peanuts garnish many dishes, and peanut oil is used for frying."
      },
      {
        allergen: "egg",
        terms: ["pad thai", "khao soi", "fried rice", "omelette", "kai jeow"],
        note: "Egg is often folded into pad thai, fried rice and khao soi."
      },
      {
        allergen: "soy",
        terms: ["soy sauce", "sweet soy", "dark soy", "hoisin", "pad see ew"],
        note: "Soy sauce and sweet soy appear in noodle stir-fries."
      },
      {
        allergen: "wheat",
        terms: ["soy sauce", "egg noodle", "wonton", "spring roll", "pad see ew"],
        note: "Wheat noodles and soy sauce (often brewed with wheat) are common."
      }
    ],
    askAbout: [
      "Is there fish sauce or shrimp paste in the curry paste?",
      "Can the pad thai be made without peanuts and with a clean wok?",
      "Is the spring roll wrapper wheat or rice?"
    ],
    safeBets: ["steamed jasmine rice", "plain grilled chicken", "fresh fruit", "stir-fried plain vegetables"]
  },
  {
    id: "japanese",
    label: "Japanese",
    emoji: "🇯🇵",
    languages: ["ja", "en"],
    watchOut: "Dashi is fish; soy sauce usually contains wheat; tempura batter contains egg and wheat.",
    hidden: [
      {
        allergen: "fish",
        terms: ["dashi", "bonito", "katsuobushi", "niboshi", "miso soup", "udon", "ramen", "tsuyu", "takoyaki"],
        note: "Dashi is made from bonito flakes or dried sardines and is in miso soup, udon broth and many simmered dishes."
      },
      {
        allergen: "wheat",
        terms: ["soy sauce", "udon", "ramen", "panko", "tempura", "gyoza", "okonomiyaki", "yakisoba"],
        note: "Udon, ramen, panko, gyoza skins and most soy sauce contain wheat."
      },
      {
        allergen: "soy",
        terms: ["soy sauce", "shoyu", "miso", "edamame", "teriyaki", "ponzu", "natto"],
        note: "Soy sauce, miso and teriyaki are soy-based."
      },
      {
        allergen: "egg",
        terms: ["tempura", "tamago", "katsudon", "oyakodon", "mayonnaise", "okonomiyaki"],
        note: "Tempura batter, tamago and rice bowls often include egg."
      },
      {
        allergen: "shellfish",
        terms: ["dashi", "ebi", "tempura", "takoyaki", "okonomiyaki"],
        note: "Shrimp and crab appear in tempura, takoyaki and some dashi."
      },
      {
        allergen: "sesame",
        terms: ["goma", "sesame", "gomasio", "shichimi"],
        note: "Sesame oil and toasted sesame are common finishes."
      }
    ],
    askAbout: [
      "Is the broth made with dashi (bonito or sardine)?",
      "Does the soy sauce contain wheat?",
      "Is the tempura batter made with egg and wheat flour?"
    ],
    safeBets: ["plain steamed rice", "plain grilled fish (no soy)", "fresh fruit", "plain sashimi (confirm knife and board)"]
  },
  {
    id: "chinese",
    label: "Chinese",
    emoji: "🇨🇳",
    languages: ["zh", "en"],
    watchOut: "Oyster sauce, soy sauce and peanut oil are default, not exceptions.",
    hidden: [
      {
        allergen: "soy",
        terms: ["soy sauce", "oyster sauce", "hoisin", "doubanjiang", "fermented bean", "tofu", "chow mein"],
        note: "Soy sauce and fermented bean pastes season most wok dishes."
      },
      {
        allergen: "shellfish",
        terms: ["oyster sauce", "dried shrimp", "xO sauce", "har gow", "shumai"],
        note: "Oyster sauce is used in many vegetable and meat stir-fries."
      },
      {
        allergen: "fish",
        terms: ["oyster sauce", "fish sauce", "dried anchovy", "xO sauce"],
        note: "Fish sauce and dried seafood are common in southern Chinese cooking."
      },
      {
        allergen: "wheat",
        terms: ["noodle", "dumpling", "wonton", "bao", "soy sauce", "chow mein", "spring roll"],
        note: "Wheat noodles, dumpling wrappers and soy sauce are everywhere."
      },
      {
        allergen: "peanut",
        terms: ["peanut", "kung pao", "dan dan", "peanut oil", "satay"],
        note: "Peanut oil is a common frying oil; kung pao and dan dan noodles contain peanuts."
      },
      {
        allergen: "sesame",
        terms: ["sesame oil", "sesame paste", "jianbing", "tang yuan"],
        note: "Sesame oil is a standard finishing oil."
      }
    ],
    askAbout: [
      "Is oyster sauce or fish sauce used in this dish?",
      "Is the noodle wheat or rice?",
      "Is it fried in peanut oil?"
    ],
    safeBets: ["steamed white rice", "plain steamed vegetables", "plain boiled chicken", "fresh fruit"]
  },
  {
    id: "korean",
    label: "Korean",
    emoji: "🇰🇷",
    languages: ["ko", "en"],
    watchOut: "Kimchi often contains shrimp paste; gochujang and soy sauce contain wheat and soy.",
    hidden: [
      {
        allergen: "shellfish",
        terms: ["kimchi", "saeujeot", "shrimp paste", "jeotgal", "seafood pancake", "haemul"],
        note: "Traditional kimchi is often fermented with salted shrimp (saeujeot)."
      },
      {
        allergen: "fish",
        terms: ["fish sauce", "anchovy", "myeolchi", "dashi", "kimchi", "jeotgal"],
        note: "Anchovy stock and fish sauce are base seasonings."
      },
      {
        allergen: "soy",
        terms: ["soy sauce", "ganjang", "doenjang", "gochujang", "tofu", "jjigae"],
        note: "Soy sauce, doenjang and gochujang are soy-based."
      },
      {
        allergen: "wheat",
        terms: ["soy sauce", "noodle", "janchi guksu", "jjajang", "mandu", "gochujang"],
        note: "Noodles, dumplings and most soy sauce contain wheat."
      },
      {
        allergen: "sesame",
        terms: ["sesame oil", "sesame seeds", "goma", "bibimbap"],
        note: "Sesame oil is used at the table and in almost every banchan."
      },
      {
        allergen: "egg",
        terms: ["egg", "gyeran", "bibimbap", "jjigae"],
        note: "Egg is often added to bibimbap, stews and rice bowls."
      }
    ],
    askAbout: [
      "Was the kimchi made with salted shrimp?",
      "Is there soy sauce or gochujang in the marinade?",
      "Can the bibimbap be made without egg?"
    ],
    safeBets: ["plain steamed rice", "plain grilled beef (no marinade)", "plain vegetables", "fresh fruit"]
  },
  {
    id: "vietnamese",
    label: "Vietnamese",
    emoji: "🇻🇳",
    languages: ["vi", "en"],
    watchOut: "Fish sauce (nuoc mam) is in nearly everything, including dipping sauces.",
    hidden: [
      {
        allergen: "fish",
        terms: ["fish sauce", "nuoc mam", "nuoc cham", "pho", "bun", "goi cuon"],
        note: "Fish sauce is the primary seasoning and the base of nuoc cham dipping sauce."
      },
      {
        allergen: "shellfish",
        terms: ["shrimp paste", "mam tom", "nuoc cham", "banh xeo"],
        note: "Shrimp paste and dried shrimp appear in dipping sauces and some noodles."
      },
      {
        allergen: "peanut",
        terms: ["peanut", "nuoc cham", "goi cuon", "pho", "banh mi"],
        note: "Peanuts garnish many noodle bowls and spring rolls."
      },
      {
        allergen: "wheat",
        terms: ["banh mi", "soy sauce", "egg noodle", "hoisin"],
        note: "Banh mi baguettes, egg noodles and hoisin contain wheat."
      },
      {
        allergen: "soy",
        terms: ["hoisin", "soy sauce", "tofu", "pho"],
        note: "Hoisin and soy sauce are common at the table."
      },
      {
        allergen: "egg",
        terms: ["banh xeo", "egg", "banh mi"],
        note: "Banh xeo batter and some banh mi fillings contain egg."
      }
    ],
    askAbout: [
      "Is there fish sauce or shrimp paste in the broth or dipping sauce?",
      "Can the spring rolls be made without peanuts?",
      "Is the banh mi bread wheat-based?"
    ],
    safeBets: ["plain steamed rice", "plain grilled chicken", "fresh fruit", "plain rice noodles (confirm broth)"]
  },
  {
    id: "indian",
    label: "Indian",
    emoji: "🇮🇳",
    languages: ["hi", "en"],
    watchOut: "Ghee and cream are default; cashew paste thickens curries; naan contains wheat.",
    hidden: [
      {
        allergen: "milk",
        terms: ["ghee", "paneer", "cream", "malai", "butter", "yogurt", "curd", "raita", "kulfi", "lassi", "naan"],
        note: "Ghee, cream, paneer and yogurt are used across curries, breads and desserts."
      },
      {
        allergen: "tree_nut",
        terms: ["cashew", "kaju", "almond", "badam", "pistachio", "pista", "korma", "pasanda", "biryani"],
        note: "Cashew paste thickens korma and pasanda; biryani may include nuts."
      },
      {
        allergen: "peanut",
        terms: ["peanut", "groundnut", "moongphali", "peanut oil"],
        note: "Peanut oil is used in some regions; chutneys may contain peanuts."
      },
      {
        allergen: "wheat",
        terms: ["naan", "roti", "chapati", "paratha", "samosa", "pakora", "maida"],
        note: "Naan, roti, samosa and pakora are wheat-based."
      },
      {
        allergen: "mustard",
        terms: ["mustard oil", "sarson", "rai"],
        note: "Mustard oil is common in Bengali and North Indian cooking."
      },
      {
        allergen: "sesame",
        terms: ["til", "sesame", "tahini", "halwa"],
        note: "Sesame appears in chutneys, sweets and some breads."
      }
    ],
    askAbout: [
      "Is ghee or cream used in this curry?",
      "Does the gravy contain cashew paste?",
      "Is the bread made with wheat flour (maida or atta)?"
    ],
    safeBets: ["plain steamed rice", "plain grilled chicken (no marinade)", "plain dal (confirm ghee)", "fresh fruit"]
  },
  {
    id: "mexican",
    label: "Mexican",
    emoji: "🇲🇽",
    languages: ["es", "en"],
    watchOut: "Mole contains nuts and chocolate; crema and queso are dairy; flour tortillas are wheat.",
    hidden: [
      {
        allergen: "milk",
        terms: ["crema", "queso", "cheese", "mantequilla", "flan", "tres leches"],
        note: "Crema, queso fresco and butter appear in most plates and desserts."
      },
      {
        allergen: "wheat",
        terms: ["tortilla de harina", "flour tortilla", "burrito", "empanada", "pan dulce"],
        note: "Flour tortillas, burritos and empanadas are wheat-based."
      },
      {
        allergen: "peanut",
        terms: ["mole", "cacahuate", "peanut", "salsa de cacahuate"],
        note: "Mole sauces can include peanuts and other nuts."
      },
      {
        allergen: "tree_nut",
        terms: ["mole", "almendra", "nuez", "piñon", "pepita"],
        note: "Mole and some sauces include almonds, walnuts or pine nuts."
      },
      {
        allergen: "shellfish",
        terms: ["camaron", "coctel", "mariscos", "pulpo"],
        note: "Seafood cocktails and mariscos are common coastal dishes."
      },
      {
        allergen: "egg",
        terms: ["mayonesa", "huevo", "flan", "chilaquiles"],
        note: "Mayonnaise, egg toppings and flan contain egg."
      }
    ],
    askAbout: [
      "Does the mole contain nuts or peanuts?",
      "Is the tortilla corn or wheat?",
      "Can it be made without crema or queso?"
    ],
    safeBets: ["corn tortillas", "plain grilled chicken", "plain rice", "fresh fruit"]
  },
  {
    id: "italian",
    label: "Italian",
    emoji: "🇮🇹",
    languages: ["it", "en"],
    watchOut: "Fresh pasta contains egg; pesto contains pine nuts and cheese; anchovy hides in sauces.",
    hidden: [
      {
        allergen: "wheat",
        terms: ["pasta", "pane", "pizza", "gnocchi", "focaccia", "bruschetta", "semolina"],
        note: "Pasta, bread and pizza are wheat-based."
      },
      {
        allergen: "milk",
        terms: ["burro", "panna", "formaggio", "parmigiano", "pecorino", "mozzarella", "ricotta", "gelato"],
        note: "Butter, cream and aged cheese are used in sauces and finishes."
      },
      {
        allergen: "egg",
        terms: ["pasta fresca", "fresh pasta", "tagliatelle", "carbonara", "tiramisu", "maionese"],
        note: "Fresh pasta, carbonara and tiramisu contain egg."
      },
      {
        allergen: "tree_nut",
        terms: ["pesto", "pinoli", "pine nut", "mandorla", "almond", "nocciola", "hazelnut"],
        note: "Pesto contains pine nuts; almond and hazelnut appear in desserts."
      },
      {
        allergen: "fish",
        terms: ["acciuga", "anchovy", "puttanesca", "caesar", "salsa worcester"],
        note: "Anchovy is used in puttanesca, Caesar dressing and some sauces."
      },
      {
        allergen: "shellfish",
        terms: ["frutti di mare", "gambero", "vongole", "cozze", "scampi"],
        note: "Seafood pasta and risotto are common."
      }
    ],
    askAbout: [
      "Is the pasta fresh (with egg) or dried?",
      "Does the pesto contain pine nuts and cheese?",
      "Is there anchovy in the sauce?"
    ],
    safeBets: ["plain grilled fish", "plain risotto (confirm broth and butter)", "steamed vegetables", "fresh fruit"]
  },
  {
    id: "french",
    label: "French",
    emoji: "🇫🇷",
    languages: ["fr", "en"],
    watchOut: "Butter and cream are the base; baguette is wheat; Dijon and anchovy hide in sauces.",
    hidden: [
      {
        allergen: "milk",
        terms: ["beurre", "creme", "fromage", "lait", "sauce beurre blanc", "croissant", "pain au chocolat"],
        note: "Butter and cream are used in sauces, pastries and finishes."
      },
      {
        allergen: "wheat",
        terms: ["baguette", "pain", "tarte", "croissant", "pate", "farine", "brioche"],
        note: "Bread, pastry and flour-based sauces are central."
      },
      {
        allergen: "egg",
        terms: ["mayonnaise", "oeuf", "omelette", "tarte", "creme anglaise", "brioche"],
        note: "Egg is used in pastry, mayonnaise and desserts."
      },
      {
        allergen: "mustard",
        terms: ["moutarde", "dijon", "sauce dijonnaise"],
        note: "Dijon mustard is common in dressings and sauces."
      },
      {
        allergen: "fish",
        terms: ["anchois", "anchovy", "sauce worcester", "caesar", "bouillabaisse"],
        note: "Anchovy is used in sauces and stocks."
      },
      {
        allergen: "sulphites",
        terms: ["vin", "wine", "vinaigre", "vinegar"],
        note: "Wine and vinegar are common in sauces; sulphites may be present."
      }
    ],
    askAbout: [
      "Is there butter or cream in this dish?",
      "Does the sauce contain Dijon mustard?",
      "Is anchovy used in the stock or dressing?"
    ],
    safeBets: ["plain grilled meat", "steamed vegetables", "plain salad with oil and lemon", "fresh fruit"]
  },
  {
    id: "spanish",
    label: "Spanish",
    emoji: "🇪🇸",
    languages: ["es", "en"],
    watchOut: "Paella and tapas often contain shellfish; aioli contains egg; turrón contains nuts.",
    hidden: [
      {
        allergen: "shellfish",
        terms: ["paella", "gamba", "marisco", "mejillones", "almejas", "pulpo"],
        note: "Paella and tapas frequently include shrimp, mussels and clams."
      },
      {
        allergen: "fish",
        terms: ["anchoa", "bacalao", "atun", "salsa worcester"],
        note: "Anchovy, cod and tuna appear in tapas and sauces."
      },
      {
        allergen: "egg",
        terms: ["aioli", "mayonesa", "tortilla espanola", "huevo"],
        note: "Aioli, mayonnaise and Spanish tortilla contain egg."
      },
      {
        allergen: "milk",
        terms: ["queso", "leche", "mantequilla", "flan", "crema catalana"],
        note: "Cheese and dairy desserts are common."
      },
      {
        allergen: "tree_nut",
        terms: ["turron", "almendra", "nuez", "piñon"],
        note: "Turrón and many desserts contain almonds or pine nuts."
      },
      {
        allergen: "wheat",
        terms: ["pan", "bocadillo", "empanada", "croqueta"],
        note: "Bread, bocadillos and croquettes contain wheat."
      }
    ],
    askAbout: [
      "Does the paella contain shellfish or fish stock?",
      "Does the aioli contain egg?",
      "Are the croquettes made with wheat flour?"
    ],
    safeBets: ["plain grilled meat", "patatas bravas (confirm sauce)", "steamed vegetables", "fresh fruit"]
  },
  {
    id: "greek",
    label: "Greek",
    emoji: "🇬🇷",
    languages: ["el", "en"],
    watchOut: "Feta and yogurt are everywhere; phyllo and baklava bring wheat and nuts; tahini is sesame.",
    hidden: [
      {
        allergen: "milk",
        terms: ["feta", "yogurt", "yiaourti", "mizithra", "butter", "galaktoboureko"],
        note: "Feta, yogurt and butter are used in mezze, sauces and desserts."
      },
      {
        allergen: "wheat",
        terms: ["pita", "phyllo", "filo", "spanakopita", "baklava", "bread"],
        note: "Pita, phyllo and pastries are wheat-based."
      },
      {
        allergen: "tree_nut",
        terms: ["baklava", "walnut", "almond", "pistachio", "kataifi"],
        note: "Baklava and many sweets contain walnuts, almonds or pistachios."
      },
      {
        allergen: "sesame",
        terms: ["tahini", "tahini sauce", "sesame", "halva"],
        note: "Tahini and sesame appear in dips and sweets."
      },
      {
        allergen: "fish",
        terms: ["anchovy", "sardine", "taramasalata", "fish roe"],
        note: "Taramasalata contains fish roe; grilled fish is common."
      },
      {
        allergen: "egg",
        terms: ["avgolemono", "mayonnaise", "custard"],
        note: "Avgolemono sauce and some desserts contain egg."
      }
    ],
    askAbout: [
      "Does the dip contain tahini (sesame)?",
      "Is the phyllo made with wheat and butter?",
      "Does the sauce contain egg?"
    ],
    safeBets: ["plain grilled fish", "plain rice", "steamed vegetables", "fresh fruit"]
  },
  {
    id: "middle_eastern",
    label: "Middle Eastern",
    emoji: "🧆",
    languages: ["ar", "tr", "en"],
    watchOut: "Tahini is sesame; pita is wheat; baklava and halva bring nuts and sesame.",
    hidden: [
      {
        allergen: "sesame",
        terms: ["tahini", "tahina", "halva", "hummus", "baba ganoush", "sesame"],
        note: "Tahini is used in hummus, baba ganoush and many sauces."
      },
      {
        allergen: "wheat",
        terms: ["pita", "flatbread", "tabbouleh", "bulgur", "kibbeh", "baklava"],
        note: "Pita, bulgur and kibbeh contain wheat."
      },
      {
        allergen: "tree_nut",
        terms: ["pistachio", "almond", "walnut", "pine nut", "baklava", "kunafa"],
        note: "Baklava, kunafa and some rice dishes contain nuts."
      },
      {
        allergen: "milk",
        terms: ["yogurt", "labneh", "ayran", "butter", "ghee", "cheese"],
        note: "Yogurt, labneh and butter are common in mezze and sauces."
      },
      {
        allergen: "egg",
        terms: ["egg", "mayonnaise", "custard"],
        note: "Egg appears in some mezze and desserts."
      }
    ],
    askAbout: [
      "Does the hummus or sauce contain tahini?",
      "Is the bread wheat-based?",
      "Does the dish contain pistachios or pine nuts?"
    ],
    safeBets: ["plain grilled meat", "plain rice", "grilled vegetables", "fresh fruit"]
  },
  {
    id: "ethiopian",
    label: "Ethiopian",
    emoji: "🇪🇹",
    languages: ["en"],
    watchOut: "Injera may contain wheat; niter kibbeh is clarified butter; some stews use nut pastes.",
    hidden: [
      {
        allergen: "wheat",
        terms: ["injera", "doro wat", "bread"],
        note: "Injera is usually teff but can be blended with wheat; ask."
      },
      {
        allergen: "milk",
        terms: ["niter kibbeh", "kibbeh", "butter", "ghee", "ayib"],
        note: "Niter kibbeh is spiced clarified butter used in many stews."
      },
      {
        allergen: "egg",
        terms: ["doro wat", "egg"],
        note: "Doro wat traditionally includes boiled egg."
      },
      {
        allergen: "sesame",
        terms: ["sesame", "tahini", "halva"],
        note: "Sesame appears in some stews and sweets."
      }
    ],
    askAbout: [
      "Is the injera 100% teff or blended with wheat?",
      "Is niter kibbeh (butter) used in this stew?",
      "Does the dish contain egg?"
    ],
    safeBets: ["plain teff injera", "plain grilled meat", "lentil stew (confirm butter)", "fresh fruit"]
  },
  {
    id: "american",
    label: "American / café",
    emoji: "🍔",
    languages: ["en"],
    watchOut: "Buns are wheat and often sesame; fryers are shared; dressings contain egg and dairy.",
    hidden: [
      {
        allergen: "wheat",
        terms: ["bun", "bread", "burger", "sandwich", "pancake", "waffle", "fried chicken"],
        note: "Buns, breading and breakfast batters contain wheat."
      },
      {
        allergen: "sesame",
        terms: ["sesame bun", "sesame seed", "bagel", "hummus"],
        note: "Burger buns and bagels are often topped with sesame."
      },
      {
        allergen: "milk",
        terms: ["cheese", "butter", "cream", "milkshake", "ranch", "ice cream"],
        note: "Cheese, butter, creamy dressings and shakes contain dairy."
      },
      {
        allergen: "egg",
        terms: ["mayonnaise", "aioli", "ranch", "batter", "pancake"],
        note: "Mayo-based sauces and batters contain egg."
      },
      {
        allergen: "peanut",
        terms: ["peanut", "peanut butter", "peanut oil", "satay"],
        note: "Peanut butter, satay and peanut oil appear in sauces and fryers."
      },
      {
        allergen: "soy",
        terms: ["soy", "tofu", "soy sauce", "teriyaki", "vegan patty"],
        note: "Soy is common in sauces, marinades and plant-based patties."
      }
    ],
    askAbout: [
      "Is the bun toasted in the same area as sesame buns?",
      "Is the fryer shared with shrimp, fish or nut-crusted items?",
      "Does the dressing contain egg or dairy?"
    ],
    safeBets: ["plain grilled chicken", "plain rice", "steamed vegetables", "fresh fruit"]
  },
  {
    id: "other",
    label: "Not sure",
    emoji: "🌍",
    languages: ["en"],
    watchOut: "When the cuisine is unclear, ask about sauces, stocks, fryers and garnishes.",
    hidden: [],
    askAbout: [
      "What oil is used to fry this dish?",
      "Is there a stock, sauce or marinade I should know about?",
      "Can it be prepared with clean utensils and a clean surface?"
    ],
    safeBets: ["plain steamed rice", "plain grilled protein", "steamed vegetables", "fresh fruit"]
  }
];

export const CUISINE_BY_ID = Object.fromEntries(
  CUISINES.map((c) => [c.id, c])
) as Record<string, CuisinePrior>;

export function guessCuisine(text: string): string {
  const t = text.toLowerCase();
  const signals: Array<[string, string[]]> = [
    ["thai", ["thai", "pad thai", "som tam", "tom yum", "green curry", "massaman", "khao soi", "nam pla"]],
    ["japanese", ["japanese", "sushi", "ramen", "udon", "tempura", "miso", "dashi", "donburi", "izakaya"]],
    ["chinese", ["chinese", "dim sum", "wonton", "chow mein", "kung pao", "dan dan", "mapo", "bao"]],
    ["korean", ["korean", "kimchi", "bibimbap", "bulgogi", "gochujang", "tteokbokki", "jjigae"]],
    ["vietnamese", ["vietnamese", "pho", "banh mi", "goi cuon", "bun cha", "nuoc cham"]],
    ["indian", ["indian", "curry", "naan", "paneer", "biryani", "tikka", "masala", "dal"]],
    ["mexican", ["mexican", "taco", "burrito", "enchilada", "mole", "quesadilla", "salsa"]],
    ["italian", ["italian", "pasta", "pizza", "risotto", "pesto", "carbonara", "lasagna"]],
    ["french", ["french", "baguette", "croissant", "bistro", "confit", "ratatouille"]],
    ["spanish", ["spanish", "tapas", "paella", "jamon", "croqueta", "gazpacho"]],
    ["greek", ["greek", "souvlaki", "moussaka", "tzatziki", "feta", "gyro"]],
    ["middle_eastern", ["lebanese", "turkish", "hummus", "falafel", "shawarma", "kebab", "tahini", "mezze"]],
    ["ethiopian", ["ethiopian", "injera", "doro wat", "berbere"]],
    ["american", ["burger", "sandwich", "pancake", "waffle", "fried chicken", "bbq"]]
  ];
  let best = "other";
  let bestScore = 0;
  for (const [id, words] of signals) {
    const score = words.reduce((n, w) => (t.includes(w) ? n + 1 : n), 0);
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}
