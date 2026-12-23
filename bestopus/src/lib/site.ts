/** The app lives under /app on the same site. Set NEXT_PUBLIC_APP_URL only for a separate host. */
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "/app").replace(/\/$/, "");

export const LOGIN_URL = `${APP_URL}/login`;
export const REGISTER_URL = `${APP_URL}/register`;

export const BAR_KG = 20;

/** The plate already on the bar in the hero, then one plate per part of the app. */
export const EMBLEM_KG = 25;

export type Plate = {
  engraving: string;
  kg: number;
  name: string;
  title: string;
  body: string;
};

export const PLATES: Plate[] = [
  {
    engraving: "MEMBERS",
    kg: 20,
    name: "Members",
    title: "See who is about to lapse.",
    body: "Every member, plan, expiry date and due in one list, with the soonest expiry at the top.",
  },
  {
    engraving: "PAYMENTS",
    kg: 15,
    name: "Payments",
    title: "Every rupee gets a receipt.",
    body: "Take cash, UPI, card or bank transfer. Part payments and discounts are recorded too, each under its own receipt number.",
  },
  {
    engraving: "CHECK-INS",
    kg: 10,
    name: "Check-ins",
    title: "The door knows who has paid.",
    body: "Members scan a QR code or a fingerprint. Expired memberships are stopped at the entrance.",
  },
  {
    engraving: "PAYROLL",
    kg: 5,
    name: "PT and payroll",
    title: "Sessions counted. Commission worked out.",
    body: "Log a PT session and the pack counts down. Salaries and trainer commission add up by month.",
  },
  {
    engraving: "WHATSAPP",
    kg: 2.5,
    name: "WhatsApp",
    title: "Stop typing the same reminder.",
    body: "Expiry, dues, receipt and birthday messages go out from templates you can edit or switch off.",
  },
  {
    engraving: "ASK AI",
    kg: 1.25,
    name: "AI assistant",
    title: "Ask your books a question.",
    body: "“Who expires this week?” It answers from your own records, and changes nothing until you confirm.",
  },
];

/** Total on the bar once `count` module plates are loaded on both sides. */
export function loadedKg(count: number) {
  return (
    BAR_KG + 2 * (EMBLEM_KG + PLATES.slice(0, count).reduce((sum, plate) => sum + plate.kg, 0))
  );
}
