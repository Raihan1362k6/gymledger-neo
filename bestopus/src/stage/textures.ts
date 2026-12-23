import {
  CanvasTexture,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import {
  addMonths,
  formatDay,
  formatRupees,
  GYM_NAME,
  members,
  plans,
} from "@/lib/demo-gym";
import { seeded } from "./math";
import { LIP, PAGE_D, PAGE_W } from "./sizes";

export interface Faces {
  display: string;
  mono: string;
}

export interface Footprint {
  x: number;
  z: number;
  w: number;
  d: number;
  turn?: number;
  strength?: number;
}

const INK = "rgba(14, 46, 34, 0.9)";
const RULE = "rgba(38, 118, 82, 0.36)";
const RED_RULE = "rgba(196, 66, 78, 0.6)";

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  return { canvas, g: context };
}

function texture(canvas: HTMLCanvasElement, isColor = true) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = isColor ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 8;
  return t;
}

function line(
  g: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

/* ---------- The open ledger ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

function pageRows(side: "left" | "right", count: number) {
  return Array.from({ length: count }, (_, i) => {
    const member = members[(i * 3 + (side === "left" ? 0 : 5)) % members.length];
    const plan = plans[(i * 2 + (i % 3)) % plans.length];
    if (side === "left") {
      const minutes = 5 * 60 + 52 + i * 7 + (i % 4) * 2;
      return [
        `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
        member.name,
        i % 3 === 1 ? "Fingerprint" : "QR",
        plan.name,
      ];
    }
    return [`GL-${182 + i}`, member.name, plan.name, formatRupees(plan.price)];
  });
}

/** One ruled page. The tint is the pale green real account books are printed on. */
export function ledgerPage(side: "left" | "right", width: number, faces: Faces) {
  const u = width / PAGE_W;
  const { canvas, g } = surface(width, PAGE_D * u);
  const h = canvas.height;
  const random = seeded(side === "left" ? 7 : 19);

  g.fillStyle = "#dfe9d8";
  g.fillRect(0, 0, width, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${random() > 0.5 ? "255,255,250" : "70,110,80"},${random() * 0.07})`;
    g.fillRect(random() * width, random() * h, 1 + random() * 14, 1 + random() * 2);
  }

  const start = (side === "right" ? 1.15 : 0.55) * u;
  const end = width - (side === "right" ? 0.55 : 1.15) * u;

  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  g.font = `600 ${0.5 * u}px ${faces.display}`;
  g.fillText(side === "left" ? "Day book" : GYM_NAME, start, 1.02 * u);
  g.textAlign = "right";
  g.font = `500 ${0.21 * u}px ${faces.mono}`;
  g.fillText(side === "left" ? "Check-ins" : "Receipts", end, 1.0 * u);
  g.textAlign = "left";

  const top = 1.38 * u;
  const step = 0.44 * u;
  const count = Math.floor((h - top - 0.35 * u) / step);
  const columns =
    side === "left" ? [0, 1.2, 3.85, 5.55] : [0, 1.35, 4.0, 6.9];

  g.strokeStyle = INK;
  g.lineWidth = 0.022 * u;
  line(g, start, top, end, top);
  line(g, start, top + 0.05 * u, end, top + 0.05 * u);

  g.strokeStyle = RULE;
  g.lineWidth = 0.016 * u;
  for (let i = 1; i <= count; i++) {
    line(g, 0, top + i * step, width, top + i * step);
  }
  g.lineWidth = 0.013 * u;
  g.strokeStyle = RED_RULE;
  for (const c of columns.slice(1)) {
    const x = start + (side === "right" && c > 6 ? 5.35 : c) * u - 0.16 * u;
    line(g, x, top, x, h);
    if (side === "right" && c > 6) line(g, x + 0.05 * u, top, x + 0.05 * u, h);
  }

  g.font = `500 ${0.215 * u}px ${faces.mono}`;
  g.fillStyle = INK;
  pageRows(side, count).forEach((row, i) => {
    const y = top + (i + 0.72) * step;
    row.forEach((text, c) => {
      const amount = side === "right" && c === 3;
      g.textAlign = amount ? "right" : "left";
      g.fillText(text, amount ? end : start + columns[c] * u, y);
    });
  });

  // The page falls into shade where it dives towards the spine.
  const spine = side === "right" ? 0 : width;
  const fade = g.createLinearGradient(
    spine,
    0,
    spine + (side === "right" ? 1 : -1) * 0.95 * u,
    0,
  );
  fade.addColorStop(0, "rgba(6, 26, 18, 0.72)");
  fade.addColorStop(0.35, "rgba(10, 36, 26, 0.24)");
  fade.addColorStop(1, "rgba(10, 36, 26, 0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, width, h);

  return texture(canvas);
}

/** Soft dark patches where equipment meets the paper. */
export function contactShadows(side: "left" | "right", prints: Footprint[]) {
  const u = 52;
  const { canvas, g } = surface(PAGE_W * u, PAGE_D * u);
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const away = 4000;
  for (const print of prints) {
    if (print.x > 0 !== (side === "right")) continue;
    const x = (side === "right" ? print.x : print.x + PAGE_W) * u;
    const y = (print.z + PAGE_D / 2) * u;
    // Drawn off-canvas so only its blurred shadow lands on the sheet.
    g.save();
    g.shadowColor = `rgba(255, 255, 255, ${print.strength ?? 0.62})`;
    g.shadowBlur = 20;
    g.shadowOffsetX = away;
    g.translate(x - away, y);
    g.rotate(-(print.turn ?? 0));
    g.fillStyle = "#fff";
    g.fillRect((-print.w / 2) * u, (-print.d / 2) * u, print.w * u, print.d * u);
    g.restore();
  }
  return texture(canvas, false);
}

export function pageEdges() {
  const { canvas, g } = surface(4, 128);
  const random = seeded(3);
  for (let y = 0; y < 128; y++) {
    const v = 176 + random() * 58;
    g.fillStyle = `rgb(${v * 0.96}, ${v}, ${v * 0.92})`;
    g.fillRect(0, y, 4, 1);
  }
  const t = texture(canvas);
  t.wrapS = RepeatWrapping;
  return t;
}

/* ---------- The cover ---------- */

/** Pebbled leather, as a tiling height map. */
export function leatherGrain() {
  const size = 256;
  const { canvas, g } = surface(size, size);
  const random = seeded(11);
  g.fillStyle = "#777";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const x = random() * size;
    const y = random() * size;
    const r = 2 + random() * 4.5;
    const v = Math.round(70 + random() * 130);
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        if (x + dx < -r || x + dx > size + r || y + dy < -r || y + dy > size + r)
          continue;
        g.fillStyle = `rgba(${v},${v},${v},0.55)`;
        g.beginPath();
        g.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const t = texture(canvas, false);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  return t;
}

/**
 * Front cover of a half-bound account book: cloth boards, leather spine and
 * corners, foil stamping. The second canvas packs height, roughness and
 * metalness into red, green and blue.
 */
export function coverArt(faces: Faces) {
  const W = 1024;
  const u = W / (PAGE_W + LIP);
  const H = Math.round((PAGE_D + LIP * 2) * u);
  const { canvas: paint, g } = surface(W, H);
  const { canvas: relief, g: r } = surface(W, H);
  const random = seeded(23);

  g.fillStyle = "#11503a";
  g.fillRect(0, 0, W, H);
  r.fillStyle = "rgb(120, 214, 0)";
  r.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) {
    g.fillStyle = `rgba(${random() > 0.5 ? "160,230,195" : "0,14,8"},${0.03 + random() * 0.07})`;
    g.fillRect(0, y, W, 1);
    r.fillStyle = `rgba(${random() > 0.5 ? "190,214,0" : "60,214,0"},0.4)`;
    r.fillRect(0, y, W, 1);
  }
  for (let x = 0; x < W; x += 2) {
    g.fillStyle = `rgba(${random() > 0.5 ? "160,230,195" : "0,14,8"},${0.03 + random() * 0.06})`;
    g.fillRect(x, 0, 1, H);
  }

  const spine = 1.5 * u;
  const corner = 2.1 * u;
  const leather = (context: CanvasRenderingContext2D) => {
    context.fillRect(0, 0, spine, H);
    for (const y of [0, H]) {
      context.beginPath();
      context.moveTo(W, y);
      context.lineTo(W - corner, y);
      context.lineTo(W, y ? H - corner : corner);
      context.fill();
    }
  };
  g.fillStyle = "#0a1712";
  leather(g);
  r.fillStyle = "rgb(168, 128, 0)";
  leather(r);

  // Foil: the same drawing goes to both canvases, once as colour, once as metal.
  const foil = (context: CanvasRenderingContext2D, color: string) => {
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = 0.035 * u;
    line(context, spine + 0.12 * u, 0, spine + 0.12 * u, H);
    line(context, W - corner - 0.16 * u, 0, W, corner + 0.16 * u);
    line(context, W - corner - 0.16 * u, H, W, H - corner - 0.16 * u);

    const cx = (spine + W) / 2;
    const size = 1.9 * u;
    context.lineWidth = 0.075 * u;
    context.beginPath();
    context.roundRect(cx - size / 2, 3.3 * u, size, size, 0.48 * u);
    context.stroke();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `800 ${0.92 * u}px ${faces.display}`;
    context.letterSpacing = `${-0.05 * u}px`;
    context.fillText("GL", cx - 0.02 * u, 3.3 * u + size / 2 + 0.05 * u);
    context.font = `600 ${0.98 * u}px ${faces.display}`;
    context.fillText("GymLedger", cx, 6.55 * u);
    context.letterSpacing = "0px";
    context.lineWidth = 0.03 * u;
    line(context, cx - 1.5 * u, 7.45 * u, cx + 1.5 * u, 7.45 * u);
  };
  foil(g, "#c4ffdf");
  foil(r, "rgb(64, 62, 255)");

  return { paint: texture(paint), relief: texture(relief, false) };
}

/* ---------- Things in the gym that carry type ---------- */

export const RECEIPT_RATIO = 2.36;

export function receiptArt(faces: Faces) {
  const W = 640;
  const H = Math.round(W * RECEIPT_RATIO);
  const { canvas, g } = surface(W, H);
  const today = new Date().toISOString().slice(0, 10);
  const inset = 48;

  g.fillStyle = "#fbfdf9";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#0b1f18";
  g.strokeStyle = "#0b1f18";

  g.beginPath();
  g.roundRect(W / 2 - 50, 64, 100, 100, 26);
  g.fill();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fbfdf9";
  g.font = `800 46px ${faces.display}`;
  g.fillText("GL", W / 2, 117);

  g.fillStyle = "#0b1f18";
  g.textBaseline = "alphabetic";
  g.font = `600 48px ${faces.display}`;
  g.fillText(GYM_NAME, W / 2, 246);
  g.font = `700 122px ${faces.display}`;
  g.fillText("GL-206", W / 2, 438);
  g.font = `500 32px ${faces.mono}`;
  g.fillText(formatDay(today), W / 2, 500);

  const dashes = (y: number) => {
    g.lineWidth = 3;
    g.setLineDash([12, 10]);
    line(g, inset, y, W - inset, y);
    g.setLineDash([]);
  };
  dashes(300);
  dashes(556);

  g.font = `500 34px ${faces.mono}`;
  [
    ["Member", "Karan Patel"],
    ["Plan", "Monthly"],
    ["Paid by", "UPI"],
    ["Valid to", formatDay(addMonths(today, 1))],
  ].forEach(([label, value], i) => {
    const y = 632 + i * 66;
    g.textAlign = "left";
    g.fillText(label, inset, y);
    g.textAlign = "right";
    g.fillText(value, W - inset, y);
  });
  dashes(880);

  g.textAlign = "left";
  g.font = `600 58px ${faces.display}`;
  g.fillText("Paid", inset, 990);
  g.textAlign = "right";
  g.font = `700 96px ${faces.display}`;
  g.fillText(formatRupees(1200), W - inset, 1000);
  dashes(1056);

  const random = seeded(41);
  for (let x = inset + 40; x < W - inset - 40; ) {
    const bar = 3 + Math.floor(random() * 4) * 3;
    g.fillRect(x, 1112, bar, 150);
    x += bar + 4 + Math.floor(random() * 3) * 4;
  }
  g.textAlign = "center";
  g.font = `500 28px ${faces.mono}`;
  g.fillText("Thank you for training", W / 2, 1330);
  g.fillText("with us.", W / 2, 1370);

  return texture(canvas);
}

/** Lamplight falling off across a dark desk. */
export function tableArt() {
  const { canvas, g } = surface(512, 512);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 512, 512);
  const pool = g.createRadialGradient(256, 256, 40, 256, 256, 236);
  pool.addColorStop(0, "#2f3f39");
  pool.addColorStop(0.36, "#18231f");
  pool.addColorStop(0.7, "#060a09");
  pool.addColorStop(1, "#000");
  g.fillStyle = pool;
  g.fillRect(0, 0, 512, 512);
  return texture(canvas);
}

export function haloArt() {
  const { canvas, g } = surface(128, 128);
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(255,255,255,0.9)");
  glow.addColorStop(0.3, "rgba(255,255,255,0.32)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  return texture(canvas);
}
