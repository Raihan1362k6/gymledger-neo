import {
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Texture,
  TorusGeometry,
} from "three";
import { Kit, type Materials } from "./kit";
import { clamp } from "./math";
import { GYM_SCALE, paperHeight } from "./sizes";
import { type Footprint, RECEIPT_RATIO } from "./textures";

const BLACK = "#12191a";
const CHARCOAL = "#222c2d";
const RUBBER = "#171d1e";
const STEEL = "#cdd6d3";
const OAK = "#b78a5c";
const GREEN = "#0f7d53";
const MINT = "#3dffa2";
const STONE = "#e8ece2";

const quarter = Math.PI / 2;

/** One object on the page. It folds flat into the paper like a pop-up book. */
export interface Piece {
  anchor: Group;
  fold: Group;
  delay: number;
  /** Folds away for the last shot, where it would stand before the monitor. */
  yields: boolean;
}

export function setPop(piece: Piece, amount: number) {
  piece.fold.visible = amount > 0.004;
  piece.fold.scale.setScalar(Math.max(amount, 0.001));
  piece.fold.rotation.x = (1 - clamp(amount)) * -1.3;
}

function squatRack() {
  const k = new Kit();
  const [w, d, h, t] = [1.25, 1.2, 2.3, 0.085];
  k.box(1.5, 0.05, 2.15, { at: [0, 0.026, 0.1], color: OAK, finish: "matte" });
  for (let i = -2; i <= 2; i++) {
    k.box(0.007, 0.003, 2.12, { at: [i * 0.3, 0.052, 0.1], color: "#6f4e30", finish: "matte" }, 0);
  }
  for (const x of [-1.12, 1.12]) {
    k.box(0.72, 0.056, 2.15, { at: [x, 0.029, 0.1], color: RUBBER, finish: "matte" });
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      k.box(t, h, t, { at: [(sx * w) / 2, h / 2 + 0.05, (sz * d) / 2] });
      for (let i = 0; i < 13; i++) {
        k.box(
          0.022,
          0.022,
          0.006,
          {
            at: [(sx * w) / 2, 0.48 + i * 0.13, (sz * (d + t)) / 2],
            color: "#5d6b6a",
          },
          0,
        );
      }
    }
    k.box(t, t, d, { at: [(sx * w) / 2, h, 0] });
    k.box(t * 0.8, 0.07, d, { at: [(sx * w) / 2, 0.6, 0], color: GREEN });
    k.box(0.05, 0.13, 0.12, { at: [(sx * w) / 2, 1.34, d / 2 + 0.09], color: GREEN });
    // Spare plates parked on the rear uprights.
    k.rod(0.022, 0.3, "z", { at: [(sx * w) / 2, 0.95, -d / 2 - 0.16], color: STEEL, finish: "steel" });
    k.rod(0.225, 0.06, "z", { at: [(sx * w) / 2, 0.95, -d / 2 - 0.09], color: RUBBER, finish: "matte" }, 30);
    k.rod(0.19, 0.05, "z", { at: [(sx * w) / 2, 0.95, -d / 2 - 0.15], color: GREEN, finish: "matte" }, 30);
  }
  k.box(w + t, t, t, { at: [0, h, -d / 2] });
  k.box(w + t, 0.16, 0.05, { at: [0, h - 0.02, d / 2], color: GREEN });
  k.rod(0.024, w, "x", { at: [0, h - 0.17, d / 2], color: STEEL, finish: "steel" });
  return k;
}

function barbell() {
  const k = new Kit(false);
  k.rod(0.017, 1.4, "x", { color: STEEL, finish: "steel" }, 12);
  for (const s of [-1, 1]) {
    k.rod(0.029, 0.44, "x", { at: [s * 0.9, 0, 0], color: STEEL, finish: "steel" });
    k.rod(0.235, 0.062, "x", { at: [s * 0.74, 0, 0], color: "#17a56d", finish: "matte" }, 36);
    k.rod(0.235, 0.05, "x", { at: [s * 0.805, 0, 0], color: "#22302e", finish: "matte" }, 36);
    k.rod(0.165, 0.04, "x", { at: [s * 0.858, 0, 0], color: "#e6ebe2", finish: "matte" }, 32);
    k.rod(0.06, 0.07, "x", { at: [s * 0.862, 0, 0], color: STEEL, finish: "steel" }, 18);
  }
  return k;
}

function treadmill() {
  const k = new Kit();
  k.box(0.8, 0.15, 1.92, { at: [0, 0.115, 0], color: CHARCOAL }, 0.04);
  k.box(0.54, 0.016, 1.62, { at: [0, 0.196, -0.06], color: "#0b0f10", finish: "matte" }, 0);
  for (const s of [-1, 1]) {
    k.box(0.085, 0.03, 1.66, { at: [s * 0.325, 0.2, -0.06], color: STEEL, finish: "steel" });
    k.box(0.065, 1.2, 0.09, { at: [s * 0.36, 0.78, 0.76], rot: [0.12, 0, 0] });
    k.box(0.05, 0.05, 0.62, { at: [s * 0.36, 1.03, 0.52], color: RUBBER, finish: "matte" });
  }
  k.box(0.78, 0.17, 0.36, { at: [0, 0.25, 0.78], color: BLACK }, 0.05);
  k.box(0.84, 0.4, 0.07, { at: [0, 1.42, 0.86], rot: [0.3, 0, 0], color: BLACK }, 0.03);
  k.box(0.62, 0.25, 0.012, { at: [0, 1.435, 0.818], rot: [0.3, 0, 0], color: "#0c3a2a", finish: "glow" }, 0);
  for (let i = 0; i < 9; i++) {
    const height = 0.05 + 0.13 * Math.abs(Math.sin(i * 0.9 + 0.5));
    k.box(
      0.035,
      height,
      0.012,
      { at: [-0.24 + i * 0.06, 1.35 + height / 2, 0.806 + height * 0.1], rot: [0.3, 0, 0], color: MINT, finish: "glow" },
      0,
    );
  }
  return k;
}

function dumbbellRack() {
  const k = new Kit();
  const width = 2.5;
  for (const s of [-1, 1]) {
    k.box(0.07, 1.12, 0.09, { at: [(s * width) / 2, 0.56, -0.14], rot: [-0.18, 0, 0] });
    k.box(0.08, 0.06, 0.66, { at: [(s * width) / 2, 0.03, 0.02] });
  }
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.27 + tier * 0.36;
    const z = 0.14 - tier * 0.13;
    const r = 0.098 - tier * 0.018;
    k.box(width, 0.035, 0.3, { at: [0, y - 0.03, z], rot: [0.32, 0, 0], color: CHARCOAL });
    for (let i = 0; i < 9; i++) {
      const x = -1.08 + i * 0.27;
      k.rod(0.016, 0.16, "z", { at: [x, y + r * 0.92, z], rot: [0.32, 0, 0], color: STEEL, finish: "steel" }, 8);
      for (const s of [-1, 1]) {
        k.rod(
          r,
          0.09,
          "z",
          {
            at: [x, y + r * 0.92 - s * 0.036, z + s * 0.108],
            rot: [0.32, 0, 0],
            color: (i + tier) % 4 === 1 ? GREEN : RUBBER,
          },
          6,
        );
      }
    }
  }
  return k;
}

function bench() {
  const k = new Kit();
  k.box(0.3, 0.085, 0.82, { at: [0, 0.47, -0.2], color: GREEN }, 0.035);
  k.box(0.3, 0.085, 0.66, { at: [0, 0.62, 0.42], rot: [-0.62, 0, 0], color: GREEN }, 0.035);
  k.box(0.07, 0.07, 1.3, { at: [0, 0.36, 0], color: BLACK });
  k.box(0.07, 0.36, 0.07, { at: [0, 0.2, -0.52] });
  k.box(0.07, 0.36, 0.07, { at: [0, 0.2, 0.5] });
  k.box(0.6, 0.06, 0.08, { at: [0, 0.03, -0.54] });
  k.box(0.6, 0.06, 0.08, { at: [0, 0.03, 0.54] });
  return k;
}

function kettlebells() {
  const k = new Kit();
  const colors = [GREEN, STONE, "#6d7b79", BLACK];
  colors.forEach((color, i) => {
    const r = 0.1 + i * 0.022;
    const x = -0.66 + i * 0.4 + i * i * 0.022;
    k.add(new SphereGeometry(r, 24, 16), { at: [x, r * 0.94, 0], color });
    k.add(new TorusGeometry(r * 0.58, r * 0.15, 10, 22), { at: [x, r * 2.05, 0], color: STEEL, finish: "steel" });
  });
  return k;
}

function trainingMat() {
  const k = new Kit(false);
  k.box(2.5, 0.036, 1.7, { at: [0, 0.018, 0], color: "#14523b", finish: "matte" }, 0.016);
  k.box(2.34, 0.003, 0.02, { at: [0, 0.037, 0.74], color: "#8fd8b4", finish: "matte" }, 0);
  k.box(2.34, 0.003, 0.02, { at: [0, 0.037, -0.74], color: "#8fd8b4", finish: "matte" }, 0);
  const ball = new Kit();
  ball.add(new SphereGeometry(0.31, 36, 24), { at: [0.86, 0.35, -0.42], color: STONE, finish: "matte" });
  return [k, ball];
}

export const MONITOR = { x: -0.52, y: 1.6, z: 0.01, w: 1.02, h: 0.6375, tilt: -0.05 };
const PRINTER_X = 0.86;

function frontDesk() {
  const k = new Kit();
  k.box(2.98, 0.06, 0.8, { at: [0, 1.045, 0], color: STONE }, 0.02);
  k.box(2.86, 0.98, 0.04, { at: [0, 0.51, -0.3], color: "#1d1712", finish: "matte" });
  for (let i = 0; i < 30; i++) {
    k.box(0.056, 0.97, 0.034, { at: [-1.385 + i * 0.0955, 0.51, -0.335], color: i % 3 ? OAK : "#a87c50", finish: "matte" });
  }
  for (const s of [-1, 1]) {
    k.box(0.05, 1.0, 0.68, { at: [s * 1.44, 0.51, 0.01], color: OAK, finish: "matte" });
    k.box(0.74, 0.9, 0.56, { at: [s * 1.0, 0.47, 0.03], color: CHARCOAL });
    for (let i = 0; i < 3; i++) {
      k.box(0.68, 0.265, 0.022, { at: [s * 1.0, 0.185 + i * 0.285, 0.318], color: "#2c3839" });
      k.box(0.2, 0.018, 0.02, { at: [s * 1.0, 0.27 + i * 0.285, 0.338], color: STEEL, finish: "steel" }, 0.006);
    }
  }
  k.box(2.8, 0.02, 0.014, { at: [0, 0.998, 0.386], color: MINT, finish: "glow" }, 0);

  // Monitor, keyboard, mouse.
  const { x, y, z, w, h, tilt } = MONITOR;
  k.box(0.36, 0.016, 0.24, { at: [x, 1.085, -0.06], color: BLACK });
  k.box(0.07, 0.32, 0.035, { at: [x, 1.22, -0.08], color: BLACK });
  k.box(w + 0.05, h + 0.05, 0.045, { at: [x, y, z - 0.026], rot: [tilt, 0, 0], color: "#0a0f10" }, 0.018);
  k.box(0.46, 0.02, 0.15, { at: [x, 1.087, 0.25], color: CHARCOAL });
  k.box(0.07, 0.022, 0.11, { at: [x + 0.34, 1.087, 0.25], color: CHARCOAL });

  // Receipt printer.
  k.box(1.02, 0.22, 0.36, { at: [PRINTER_X, 1.185, 0], color: BLACK }, 0.045);
  k.box(0.92, 0.014, 0.04, { at: [PRINTER_X, 1.293, 0], color: "#040706" }, 0);
  k.box(0.92, 0.012, 0.006, { at: [PRINTER_X, 1.13, 0.181], color: MINT, finish: "glow" }, 0);
  return k;
}

function entryGate() {
  const k = new Kit();
  for (const x of [-0.95, 0, 0.95]) {
    k.box(0.14, 0.97, 1.12, { at: [x, 0.49, 0], color: CHARCOAL }, 0.045);
    k.box(0.15, 0.022, 1.13, { at: [x, 0.985, 0], color: STEEL, finish: "steel" }, 0.008);
    k.box(0.2, 0.03, 1.2, { at: [x, 0.015, 0], color: STEEL, finish: "steel" }, 0.008);
    if (x > 0) continue;
    k.box(0.12, 0.05, 0.2, { at: [x, 1.02, -0.36], rot: [-0.2, 0, 0], color: BLACK });
    k.box(0.075, 0.008, 0.1, { at: [x, 1.047, -0.365], rot: [-0.2, 0, 0], color: "#dffff0", finish: "glow" }, 0);
  }
  return k;
}

function laneLights(lane: 0 | 1) {
  const k = new Kit(false);
  const [a, b] = lane === 0 ? [-0.95, 0] : [0, 0.95];
  for (const [x, inner] of [
    [a, 1],
    [b, -1],
  ]) {
    k.box(0.03, 0.012, 0.98, { at: [x + inner * 0.042, 0.999, 0.03], color: "#fff", finish: "glow" }, 0);
    k.box(0.012, 0.5, 0.03, { at: [x + inner * 0.072, 0.62, 0.44], color: "#fff", finish: "glow" }, 0);
    k.box(0.04, 0.42, 0.012, { at: [x + inner * 0.034, 0.66, 0.562], color: "#fff", finish: "glow" }, 0);
  }
  return k;
}

function lockers() {
  const k = new Kit();
  const count = 6;
  const w = 0.35;
  k.box(count * w + 0.06, 1.96, 0.46, { at: [0, 0.98, 0], color: BLACK });
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * w;
    k.box(w - 0.024, 1.8, 0.026, { at: [x, 1.0, 0.236], color: i === 3 ? "#1fa871" : "#176a4a" });
    for (let v = 0; v < 4; v++) {
      k.box(0.17, 0.012, 0.006, { at: [x, 1.6 + v * 0.045, 0.251], color: "#07251a" }, 0);
    }
    k.box(0.022, 0.12, 0.03, { at: [x + 0.11, 1.02, 0.258], color: STEEL, finish: "steel" }, 0.008);
  }
  return k;
}

function plant(seed: number) {
  const k = new Kit();
  k.rod(0.15, 0.36, "y", { at: [0, 0.18, 0], color: STONE, finish: "matte" }, 26, 0.2);
  k.rod(0.175, 0.02, "y", { at: [0, 0.352, 0], color: "#2a2018", finish: "matte" }, 22);
  for (let i = 0; i < 17; i++) {
    const length = 0.62 + ((i * 7 + seed) % 5) * 0.13;
    const leaf = new PlaneGeometry(1, 1, 2, 7);
    const p = leaf.getAttribute("position");
    const lean = 0.16 + (i % 4) * 0.17;
    for (let v = 0; v < p.count; v++) {
      const t = p.getY(v) + 0.5;
      const angle = lean + t * t * 0.85;
      const width = 0.12 * Math.sin(Math.PI * Math.min(0.97, 0.1 + t * 0.88)) ** 0.7;
      const crease = Math.abs(p.getX(v)) * width * 0.6;
      p.setXYZ(
        v,
        p.getX(v) * width,
        length * t * Math.cos(angle) + 0.33 + crease,
        length * t * Math.sin(angle),
      );
    }
    leaf.computeVertexNormals();
    k.add(leaf, { rot: [0, i * 2.4 + seed, 0], color: i % 3 ? "#1d7a50" : "#2f9a66", finish: "matte" });
  }
  return k;
}

function plyoBoxes() {
  const k = new Kit();
  const crate = (w: number, h: number, d: number, at: [number, number, number], turn: number) => {
    k.box(w, h, d, { at, rot: [0, turn, 0], color: "#c49a6c", finish: "matte" }, 0.012);
    k.box(w * 0.3, 0.05, d + 0.004, { at: [at[0], at[1] + h * 0.22, at[2]], rot: [0, turn, 0], color: "#2a1d12", finish: "matte" }, 0);
  };
  crate(0.92, 0.5, 0.66, [0, 0.25, 0], 0);
  crate(0.62, 0.36, 0.5, [-0.06, 0.68, 0.02], 0.22);
  crate(0.5, 0.62, 0.42, [0.86, 0.31, 0.16], -0.3);
  return k;
}

/** The oversized receipt that climbs out of the front desk printer. */
export class Receipt {
  readonly mesh: Mesh;
  private readonly rows = 36;
  private readonly width = 0.88;
  private readonly length = this.width * RECEIPT_RATIO;
  private readonly geometry = new PlaneGeometry(1, 1, 1, this.rows);
  private shown = -1;

  constructor(map: Texture) {
    this.mesh = new Mesh(
      this.geometry,
      new MeshStandardMaterial({
        map,
        roughness: 0.9,
        side: DoubleSide,
        // Paper lets light through, so the unlit side never goes grey.
        emissive: "#ffffff",
        emissiveMap: map,
        emissiveIntensity: 0.34,
      }),
    );
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.position.set(PRINTER_X, 1.28, 0);
  }

  /** printed is the share of the paper that has left the printer. */
  update(printed: number, time: number) {
    const visible = Math.max(printed, 0.015) * this.length;
    const position = this.geometry.getAttribute("position") as BufferAttribute;
    const uv = this.geometry.getAttribute("uv") as BufferAttribute;
    for (let r = 0; r <= this.rows; r++) {
      const s = visible * (1 - r / this.rows);
      const k = s / this.length;
      const drift = Math.sin(time * 0.9 + k * 2.4) * 0.035 * k * k;
      const z = -0.36 * k * k + 0.12 * k + drift;
      const y = s * (1 - 0.05 * k * k);
      for (const c of [0, 1]) {
        const i = r * 2 + c;
        position.setXYZ(i, (c - 0.5) * this.width, y, z);
        if (printed !== this.shown) uv.setXY(i, c, 1 - (visible - s) / this.length);
      }
    }
    position.needsUpdate = true;
    if (printed !== this.shown) uv.needsUpdate = true;
    this.shown = printed;
    this.geometry.computeVertexNormals();
  }
}

export interface Gym {
  root: Group;
  pieces: Piece[];
  footprints: Footprint[];
  barbell: Group;
  receipt: Receipt;
  screen: Mesh;
  lanes: MeshBasicMaterial[];
  /** Two glass wings per lane, hinged on the pedestals. */
  wings: Array<{ hinge: Group; lane: 0 | 1; swing: number }>;
}

/** Where things stand, in page units. The crowd uses the same map. */
export const FLOOR = {
  rack: { x: -6.25, z: -3.3, turn: 0.12 },
  dumbbells: { x: -2.75, z: -4.95, turn: 0 },
  bench: { x: -2.85, z: -2.35, turn: 0.5 },
  mat: { x: -5.9, z: 2.55, turn: 0.1 },
  kettlebells: { x: -2.6, z: 0.5, turn: -0.12 },
  desk: { x: 3.75, z: -1.55, turn: 0 },
  gate: { x: 7.1, z: -1.9, turn: 0 },
  treadmillA: { x: 3.35, z: 2.35, turn: -quarter },
  treadmillB: { x: 3.35, z: 4.15, turn: -quarter },
  lockers: { x: -8.05, z: 0.15, turn: quarter },
  boxes: { x: 6.75, z: 3.7, turn: -0.35 },
} as const;

export function createGym(
  materials: Materials,
  art: { receipt: Texture; screen: Texture },
): Gym {
  const root = new Group();
  const pieces: Piece[] = [];
  const footprints: Footprint[] = [];

  const stand = (
    spot: { x: number; z: number; turn: number },
    parts: Kit | Kit[],
    size: [w: number, d: number],
    delay: number,
    strength?: number,
  ) => {
    const anchor = new Group();
    anchor.position.set(spot.x, paperHeight(spot.x), spot.z);
    anchor.rotation.y = spot.turn;
    anchor.scale.setScalar(GYM_SCALE);
    const fold = new Group();
    for (const part of [parts].flat()) fold.add(part.build(materials));
    anchor.add(fold);
    root.add(anchor);
    pieces.push({
      anchor,
      fold,
      delay,
      yields: spot === FLOOR.treadmillA || spot === FLOOR.treadmillB,
    });
    if (size[0]) {
      footprints.push({
        x: spot.x,
        z: spot.z,
        turn: spot.turn,
        w: size[0] * GYM_SCALE,
        d: size[1] * GYM_SCALE,
        strength,
      });
    }
    return fold;
  };

  const rack = stand(FLOOR.rack, squatRack(), [2.9, 2.1], 0.5);
  const bar = new Group();
  bar.add(barbell().build(materials));
  rack.add(bar);

  stand(FLOOR.dumbbells, dumbbellRack(), [2.5, 0.6], 0.42);
  stand(FLOOR.bench, bench(), [0.55, 1.2], 0.6, 0.5);
  stand(FLOOR.mat, trainingMat(), [2.4, 1.6], 0.68, 0.4);
  stand(FLOOR.kettlebells, kettlebells(), [1.5, 0.22], 0.74, 0.5);
  stand(FLOOR.treadmillA, treadmill(), [0.78, 1.9], 0.32);
  stand(FLOOR.treadmillB, treadmill(), [0.78, 1.9], 0.4);
  stand(FLOOR.lockers, lockers(), [2.1, 0.44], 0.24);
  stand({ x: 8.0, z: -5.25, turn: 0 }, plant(1), [0.34, 0.34], 0.2);
  stand({ x: 0.95, z: -5.25, turn: 0 }, plant(4), [0.34, 0.34], 0.26);
  stand({ x: -8.0, z: 5.2, turn: 0 }, plant(2), [0.34, 0.34], 0.8);

  stand(FLOOR.boxes, plyoBoxes(), [1.5, 0.7], 0.3);

  const desk = stand(FLOOR.desk, frontDesk(), [2.9, 0.72], 0.05, 0.75);
  const screen = new Mesh(
    new PlaneGeometry(MONITOR.w, MONITOR.h),
    new MeshBasicMaterial({ map: art.screen, toneMapped: false }),
  );
  screen.position.set(MONITOR.x, MONITOR.y, MONITOR.z);
  screen.rotation.x = MONITOR.tilt;
  desk.add(screen);
  const receipt = new Receipt(art.receipt);
  desk.add(receipt.mesh);

  const gate = stand(FLOOR.gate, entryGate(), [0, 0], 0.14);
  for (const x of [-0.95, 0, 0.95]) {
    footprints.push({
      x: FLOOR.gate.x + x * GYM_SCALE,
      z: FLOOR.gate.z,
      w: 0.24 * GYM_SCALE,
      d: 1.15 * GYM_SCALE,
    });
  }
  const lanes = ([0, 1] as const).map((lane) => {
    const material = new MeshBasicMaterial({ toneMapped: false });
    gate.add(laneLights(lane).build({ ...materials, glow: material }));
    return material;
  });
  const wings: Gym["wings"] = [];
  for (const lane of [0, 1] as const) {
    const [a, b] = lane === 0 ? [-0.95, 0] : [0, 0.95];
    for (const [x, inner] of [
      [a, 1],
      [b, -1],
    ]) {
      const hinge = new Group();
      hinge.position.set(x + inner * 0.07, 0.6, 0.06);
      const glass = new Kit(false)
        .box(0.385, 0.62, 0.018, { at: [inner * 0.195, 0, 0], color: "#b9ffe0", finish: "glass" }, 0.008)
        .box(0.385, 0.014, 0.022, { at: [inner * 0.195, 0.312, 0], color: STEEL, finish: "steel" }, 0);
      hinge.add(glass.build(materials));
      gate.add(hinge);
      wings.push({ hinge, lane, swing: -inner * 1.42 });
    }
  }

  return { root, pieces, footprints, barbell: bar, receipt, screen, lanes, wings };
}

export const STATUS = {
  active: new Color("#14a56c"),
  expiring: new Color("#e39a2b"),
  expired: new Color("#dc4452"),
  staff: new Color("#1c2625"),
};
