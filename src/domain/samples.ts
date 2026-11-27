export interface SampleMenu {
  id: string;
  title: string;
  place: string;
  cuisine: string;
  language: string;
  emoji: string;
  text: string;
}

export const SAMPLE_MENUS: SampleMenu[] = [
  {
    id: "bangkok",
    title: "Ruen Mallika",
    place: "Bangkok, Thailand",
    cuisine: "thai",
    language: "English",
    emoji: "🇹🇭",
    text: `STARTERS
Por Pia Tod — Crisp spring rolls with glass noodles, cabbage and carrot, served with sweet chilli sauce.
Satay Gai — Grilled chicken skewers with peanut sauce and cucumber relish.
Goong Hom Pa — Deep-fried prawns wrapped in spring roll pastry, plum sauce.

SALADS
Som Tam Thai — Green papaya, long beans, tomato, peanuts and dried shrimp in lime dressing.
Yum Woon Sen — Glass noodle salad with minced pork, prawns, peanuts and chilli.

CURRIES
Gaeng Keow Wan Gai — Green curry with chicken, Thai aubergine, basil and coconut milk.
Massaman Nua — Slow-cooked beef with potato, cashew nuts and massaman curry paste.
Panang Pla — Red curry with sea bass, kaffir lime and coconut cream.

NOODLES AND RICE
Pad Thai Goong — Rice noodles with prawns, egg, tamarind, bean sprouts and crushed peanuts.
Pad See Ew — Wide rice noodles with chicken, Chinese broccoli, egg and sweet soy sauce.
Khao Pad — Fried rice with egg, spring onion and light soy sauce.
Khao Niao — Steamed sticky rice.

DESSERTS
Khao Niao Mamuang — Mango with coconut sticky rice and coconut cream.
Ruam Mit — Mixed fruit with crushed ice.`
  },
  {
    id: "tokyo",
    title: "Menya Kō",
    place: "Tokyo, Japan",
    cuisine: "japanese",
    language: "English + Japanese",
    emoji: "🇯🇵",
    text: `RAMEN
Tonkotsu Ramen — Pork broth, wheat noodles, chashu, soft egg, spring onion and nori.
Shoyu Ramen — Soy sauce broth with wheat noodles, bamboo shoots and boiled egg.
Miso Ramen — Miso broth, wheat noodles, corn, butter and minced pork.

SMALL PLATES
Edamame — Steamed young soy beans with sea salt.
Gyoza — Pan-fried pork dumplings with wheat wrapper and soy vinegar dip.
Tempura Moriawase — Prawn and seasonal vegetable tempura with tentsuyu dipping sauce.
Takoyaki — Octopus balls with bonito flakes, mayonnaise and takoyaki sauce.

SUSHI AND SASHIMI
Salmon Nigiri — Salmon over vinegared rice.
Tuna Sashimi — Sliced raw tuna with wasabi and soy sauce.
Ebi Nigiri — Cooked prawn over vinegared rice.

SOUP AND RICE
Miso Soup — Dashi, miso, tofu and wakame.
Yakitori Don — Grilled chicken skewers over rice with tare sauce.

DESSERT
Matcha Ice Cream — Green tea ice cream with toasted sesame.`
  },
  {
    id: "rome",
    title: "Trattoria del Forno",
    place: "Rome, Italy",
    cuisine: "italian",
    language: "Italian + English",
    emoji: "🇮🇹",
    text: `ANTIPASTI
Bruschetta al Pomodoro — Grilled bread with tomato, garlic, basil and olive oil.
Burrata con Prosciutto — Creamy burrata cheese with cured ham and focaccia.
Fritto Misto — Fried squid, prawns and anchovy with lemon aioli.

PRIMI
Spaghetti alla Carbonara — Fresh egg pasta with guanciale, pecorino cheese and black pepper.
Pesto Genovese — Trofie pasta with basil pesto, pine nuts, parmigiano and garlic.
Penne all'Arrabbiata — Wheat pasta with tomato, garlic and chilli.
Puttanesca — Spaghetti with tomato, olives, capers and anchovy.
Risotto ai Funghi — Arborio rice with mushrooms, butter and parmigiano.

SECONDI
Branzino alla Griglia — Grilled sea bass with lemon and herbs.
Pollo al Limone — Chicken breast with lemon, butter and parsley.
Melanzane alla Parmigiana — Aubergine baked with tomato and mozzarella.

DOLCI
Tiramisu — Mascarpone, egg, espresso and cocoa.
Gelato — House-made ice cream with hazelnut and pistachio.
Frutta Fresca — Fresh seasonal fruit.`
  },
  {
    id: "oaxaca",
    title: "Casa de la Abuela",
    place: "Oaxaca, Mexico",
    cuisine: "mexican",
    language: "Spanish + English",
    emoji: "🇲🇽",
    text: `ANTOJITOS
Guacamole — Avocado, lime, coriander and serrano chilli. Served with corn tortillas.
Quesadilla de Queso — Corn tortilla with Oaxaca cheese and epazote.
Tacos al Pastor — Corn tortillas with pork, pineapple, onion and coriander.
Chiles Rellenos — Poblano pepper stuffed with cheese, egg batter and tomato sauce.

PLATOS FUERTES
Mole Negro — Chicken with black mole of chillies, almonds, peanuts, sesame and chocolate.
Ceviche de Pescado — Sea bass cured in lime with tomato, onion and avocado.
Camarones a la Diabla — Prawns sautéed in chilli and butter sauce.
Arroz Rojo — Red rice with tomato and onion.
Frijoles Negros — Black beans with epazote.

POSTRES
Churros con Chocolate — Fried wheat dough with cinnamon sugar and chocolate sauce.
Flan Napolitano — Egg custard with caramel.
Paletas — Fresh fruit ice lollies.`
  }
];

export const LONG_MENU_NOTE =
  "A 7-course tasting menu with long descriptions. Used to demonstrate the cloud fallback when a menu exceeds the on-device context comfort limit.";

export function buildLongMenu(): string {
  const base = SAMPLE_MENUS[2].text;
  const intro = `TASTING MENU — TWELVE COURSES\nEach course is described in full, with provenance and preparation notes. Please tell your server about any allergy before ordering.\n\n`;
  return intro + Array.from({ length: 5 }, (_, i) => `PASS ${i + 1}\n${base}`).join("\n\n");
}

export const DEMO_TRIP = {
  destination: "Bangkok, Thailand",
  startDate: "2026-12-14",
  endDate: "2026-12-21",
  cuisine: "thai"
};
