/**
 * Iron Forge Fitness, the demo gym that ships inside GymLedger Neo.
 * Members, plans and prices match the app, so both tell the same story.
 */
export const GYM_NAME = "Iron Forge Fitness";

export const plans = [
  { id: "monthly", name: "Monthly", months: 1, price: 1200 },
  { id: "quarterly", name: "Quarterly", months: 3, price: 3200 },
  { id: "half-yearly", name: "Half-yearly", months: 6, price: 5800 },
  { id: "annual", name: "Annual", months: 12, price: 9999 },
] as const;

export const members = [
  { id: "karan", name: "Karan Patel" },
  { id: "arjun", name: "Arjun Nair" },
  { id: "vikram", name: "Vikram Singh" },
  { id: "neha", name: "Neha Gupta" },
  { id: "sameer", name: "Sameer Khan" },
  { id: "priya", name: "Priya Sharma" },
  { id: "rahul", name: "Rahul Verma" },
  { id: "divya", name: "Divya Menon" },
] as const;

export const methods = ["UPI", "Cash", "Card", "Bank transfer"] as const;

export type PlanId = (typeof plans)[number]["id"];
export type MemberId = (typeof members)[number]["id"];
export type Method = (typeof methods)[number];

export interface LedgerEntry {
  receiptNo: number;
  member: string;
  plan: string;
  method: string;
  amount: number;
  /** Calendar dates as YYYY-MM-DD, so they read the same in every time zone. */
  paidOn: string;
  validUntil: string;
}

export const findPlan = (id: unknown) => plans.find((p) => p.id === id);
export const findMember = (id: unknown) => members.find((m) => m.id === id);
export const findMethod = (name: unknown) => methods.find((m) => m === name);

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const formatRupees = (amount: number) => `₹${rupees.format(amount)}`;
export const formatReceipt = (receiptNo: number) => `GL-${receiptNo}`;

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const formatDay = (isoDate: string) =>
  day.format(new Date(`${isoDate}T00:00:00Z`));

/** Adds calendar months, clamping 31 Jan + 1 month to the end of February. */
export function addMonths(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)))
    .toISOString()
    .slice(0, 10);
}
