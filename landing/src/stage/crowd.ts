import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Vector3,
} from "three";
import { clamp, lerp } from "./math";

/**
 * Every person is a set of tapered capsules, and every capsule of every person
 * is an instance of one small mesh. The whole crowd is a single draw call.
 */
const RINGS = 5;
const SIDES = 14;

function limbTemplate() {
  const position: number[] = [];
  const end: number[] = [];
  const index: number[] = [];
  for (const half of [0, 1]) {
    for (let r = 0; r < RINGS; r++) {
      const angle = ((half ? r : r - (RINGS - 1)) / (RINGS - 1)) * (Math.PI / 2);
      for (let s = 0; s <= SIDES; s++) {
        const turn = (s / SIDES) * Math.PI * 2;
        position.push(
          Math.cos(angle) * Math.cos(turn),
          Math.sin(angle),
          -Math.cos(angle) * Math.sin(turn),
        );
        end.push(half);
      }
    }
  }
  const row = SIDES + 1;
  for (let r = 0; r < RINGS * 2 - 1; r++) {
    for (let s = 0; s < SIDES; s++) {
      const a = r * row + s;
      index.push(a, a + 1, a + row, a + row, a + 1, a + row + 1);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3),
  );
  // The shader works out its own normals, but without this attribute three.js
  // switches the material to flat shading.
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setAttribute("aEnd", new BufferAttribute(new Float32Array(end), 1));
  geometry.setIndex(index);
  return geometry;
}

const LIMB_INPUTS = /* glsl */ `
  attribute vec4 aFrom;
  attribute vec4 aTo;
  attribute float aEnd;
`;

const LIMB_FRAME = /* glsl */ `
  vec3 limbAxis = aTo.xyz - aFrom.xyz;
  float limbLength = length(limbAxis);
  vec3 limbY = limbLength > 0.0001 ? limbAxis / limbLength : vec3(0.0, 1.0, 0.0);
  vec3 limbX = normalize(cross(limbY, abs(limbY.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 limbZ = cross(limbX, limbY);
  vec3 limbOut = limbX * position.x + limbY * position.y + limbZ * position.z;
`;

const LIMB_POSITION = /* glsl */ `
  vec3 transformed = mix(aFrom.xyz, aTo.xyz, aEnd) + limbOut * mix(aFrom.w, aTo.w, aEnd);
`;

export class Crowd {
  readonly mesh: Mesh;
  private readonly geometry = limbTemplate();
  private readonly from: InstancedBufferAttribute;
  private readonly to: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private count = 0;

  constructor(private readonly capacity: number) {
    const instanced = (size: number) => {
      const attribute = new InstancedBufferAttribute(
        new Float32Array(capacity * size),
        size,
      );
      attribute.setUsage(DynamicDrawUsage);
      return attribute;
    };
    this.from = instanced(4);
    this.to = instanced(4);
    this.tint = instanced(3);
    this.geometry.setAttribute("aFrom", this.from);
    this.geometry.setAttribute("aTo", this.to);
    this.geometry.setAttribute("aTint", this.tint);

    const material = new MeshStandardMaterial({ roughness: 0.52 });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\n${LIMB_INPUTS}\nattribute vec3 aTint;\nvarying vec3 vTint;`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `${LIMB_FRAME}\nvTint = aTint;\nvec3 objectNormal = normalize(limbOut + limbY * (limbLength > 0.0001 ? (aFrom.w - aTo.w) / limbLength : 0.0) * (1.0 - abs(position.y)));`,
        )
        .replace("#include <begin_vertex>", LIMB_POSITION);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTint;")
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= vTint;",
        );
    };

    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    depth.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${LIMB_INPUTS}`)
        .replace("#include <begin_vertex>", `${LIMB_FRAME}\n${LIMB_POSITION}`);
    };

    this.mesh = new Mesh(this.geometry, material);
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.count = 0;
  }

  limb(a: Vector3, ra: number, b: Vector3, rb: number, color: Color) {
    if (this.count >= this.capacity) return;
    const i = this.count++;
    this.from.setXYZW(i, a.x, a.y, a.z, ra);
    this.to.setXYZW(i, b.x, b.y, b.z, rb);
    this.tint.setXYZ(i, color.r, color.g, color.b);
  }

  end() {
    this.geometry.instanceCount = this.count;
    this.from.needsUpdate = true;
    this.to.needsUpdate = true;
    this.tint.needsUpdate = true;
  }
}

/* ---------- Anatomy ---------- */

export interface Place {
  x: number;
  y: number;
  z: number;
  /** Direction faced, in radians. 0 looks down +z. */
  turn: number;
  size: number;
  color: Color;
}

const pair = (): [Vector3, Vector3] => [new Vector3(), new Vector3()];
const JOINTS = [
  "hip",
  "knee",
  "ankle",
  "toe",
  "shoulder",
  "elbow",
  "hand",
] as const;
const THIGH = 0.44;
const SHIN = 0.43;
const UPPER_ARM = 0.285;
const FOREARM = 0.255;

/** Bends a two-bone limb so its middle joint leans towards the given pole. */
function bend(
  out: Vector3,
  a: Vector3,
  c: Vector3,
  first: number,
  second: number,
  px: number,
  py: number,
  pz: number,
) {
  let dx = c.x - a.x;
  let dy = c.y - a.y;
  let dz = c.z - a.z;
  let d = Math.hypot(dx, dy, dz) || 1e-4;
  const reach = (first + second) * 0.998;
  if (d > reach) {
    const k = reach / d;
    dx *= k;
    dy *= k;
    dz *= k;
    c.set(a.x + dx, a.y + dy, a.z + dz);
    d = reach;
  }
  const ux = dx / d;
  const uy = dy / d;
  const uz = dz / d;
  const along = (first * first - second * second + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, first * first - along * along));
  const dot = px * ux + py * uy + pz * uz;
  const qx = px - ux * dot;
  const qy = py - uy * dot;
  const qz = pz - uz * dot;
  const q = Math.hypot(qx, qy, qz) || 1;
  out.set(
    a.x + ux * along + (qx / q) * off,
    a.y + uy * along + (qy / q) * off,
    a.z + uz * along + (qz / q) * off,
  );
}

/** One reusable skeleton. Index 0 is the figure's left side, 1 its right. */
export class Puppet {
  readonly pelvis = new Vector3();
  readonly chest = new Vector3();
  readonly head = new Vector3();
  readonly hip = pair();
  readonly knee = pair();
  readonly ankle = pair();
  readonly toe = pair();
  readonly shoulder = pair();
  readonly elbow = pair();
  readonly hand = pair();
  private readonly a = new Vector3();
  private readonly b = new Vector3();

  constructor(private readonly crowd: Crowd) {}

  torso(hipY: number, hipZ: number, lean: number, twist = 0) {
    const up = Math.cos(lean);
    const forward = Math.sin(lean);
    this.pelvis.set(0, hipY, hipZ);
    this.chest.set(0, hipY + 0.45 * up, hipZ + 0.45 * forward);
    this.head.set(
      0,
      this.chest.y + 0.225 * Math.cos(lean * 0.4),
      this.chest.z + 0.225 * Math.sin(lean * 0.4) + 0.018,
    );
    for (const i of [0, 1] as const) {
      const s = 1 - i * 2;
      this.hip[i].set(s * 0.09, hipY - 0.02, hipZ);
      this.shoulder[i].set(
        s * 0.19 * Math.cos(twist),
        this.chest.y,
        this.chest.z - s * 0.19 * Math.sin(twist),
      );
    }
  }

  foot(i: 0 | 1, x: number, y: number, z: number, pitch = 0, splay = 0.05) {
    const s = 1 - i * 2;
    this.ankle[i].set(s * x, y + 0.075, z);
    bend(this.knee[i], this.hip[i], this.ankle[i], THIGH, SHIN, s * splay * 4, 0, 1);
    this.toe[i].set(
      this.ankle[i].x + s * splay,
      this.ankle[i].y - 0.045 - pitch * 0.12,
      this.ankle[i].z + 0.15 * (1 - Math.abs(pitch) * 0.35),
    );
  }

  /** Arm hanging from the shoulder, swung forward by an angle. */
  swing(i: 0 | 1, angle: number, elbow: number) {
    const s = 1 - i * 2;
    const from = this.shoulder[i];
    this.elbow[i].set(
      from.x + s * 0.045,
      from.y - UPPER_ARM * Math.cos(angle),
      from.z + UPPER_ARM * Math.sin(angle),
    );
    this.hand[i].set(
      this.elbow[i].x - s * 0.03,
      this.elbow[i].y - FOREARM * Math.cos(angle + elbow),
      this.elbow[i].z + FOREARM * Math.sin(angle + elbow),
    );
  }

  /** Arm reaching for a point. */
  reach(i: 0 | 1, x: number, y: number, z: number, px = 0.5, py = -1, pz = -0.4) {
    const s = 1 - i * 2;
    this.hand[i].set(x, y, z);
    bend(this.elbow[i], this.shoulder[i], this.hand[i], UPPER_ARM, FOREARM, s * px, py, pz);
  }

  standing(time: number, sway = 1) {
    const breath = Math.sin(time * 1.3) * 0.006 * sway;
    this.torso(0.9 + breath, 0, 0.03 + Math.sin(time * 0.7) * 0.012 * sway);
    this.foot(0, 0.105, 0, 0.02);
    this.foot(1, 0.105, 0, -0.03);
    this.swing(0, 0.05, 0.22);
    this.swing(1, 0.05, 0.22);
  }

  /** phase counts strides; run blends a walk (0) into a run (1). */
  striding(phase: number, run: number) {
    const stride = lerp(0.62, 1.02, run);
    const lift = lerp(0.1, 0.3, run);
    const stance = lerp(0.6, 0.36, run);
    const bounce = Math.cos(phase * Math.PI * 4) * lerp(0.014, 0.032, run);
    const turn = Math.sin(phase * Math.PI * 2);
    this.torso(lerp(0.89, 0.87, run) + bounce, 0, lerp(0.05, 0.17, run), turn * 0.16);
    for (const i of [0, 1] as const) {
      const cycle = phase + i * 0.5;
      const p = cycle - Math.floor(cycle);
      let z: number;
      let y = 0;
      let pitch = 0;
      if (p < stance) {
        z = stride * (0.5 - p / stance);
      } else {
        const k = (p - stance) / (1 - stance);
        z = stride * (k * k * (3 - 2 * k) - 0.5);
        y = lift * Math.sin(Math.PI * k ** 0.75);
        pitch = Math.sin(Math.PI * (1 - k) ** 1.4) * lerp(0.5, 1, run);
      }
      this.foot(i, lerp(0.085, 0.06, run), y, z, pitch, 0.02);
      const arm = Math.cos((cycle + 0.5) * Math.PI * 2) * lerp(0.42, 0.85, run);
      this.swing(i, arm, lerp(0.35, 1.55, run));
    }
  }

  /** depth 0 stands tall, 1 is the bottom of a squat. Returns the bar position. */
  squatting(depth: number, bar: Vector3) {
    this.torso(lerp(0.89, 0.5, depth), -0.25 * depth, 0.1 + 0.62 * depth);
    this.foot(0, 0.19, 0, 0.02, 0, 0.09);
    this.foot(1, 0.19, 0, 0.02, 0, 0.09);
    bar.set(0, this.chest.y + 0.055, this.chest.z - 0.1);
    this.reach(0, 0.36, bar.y, bar.z, 0.4, -1, -0.5);
    this.reach(1, -0.36, bar.y, bar.z, 0.4, -1, -0.5);
  }

  /** Eases this pose towards another one: 0 keeps it, 1 copies the other. */
  settle(other: Puppet, amount: number) {
    if (amount <= 0) return;
    this.pelvis.lerp(other.pelvis, amount);
    this.chest.lerp(other.chest, amount);
    this.head.lerp(other.head, amount);
    for (const joint of JOINTS) {
      this[joint][0].lerp(other[joint][0], amount);
      this[joint][1].lerp(other[joint][1], amount);
    }
  }

  private world(local: Vector3, place: Place, out: Vector3, dx = 0, dy = 0) {
    const x = (local.x + dx) * place.size;
    const z = local.z * place.size;
    const cos = Math.cos(place.turn);
    const sin = Math.sin(place.turn);
    return out.set(
      place.x + x * cos + z * sin,
      place.y + (local.y + dy) * place.size,
      place.z - x * sin + z * cos,
    );
  }

  private part(
    place: Place,
    from: Vector3,
    ra: number,
    to: Vector3,
    rb: number,
    color = place.color,
    dxa = 0,
    dya = 0,
    dxb = 0,
    dyb = 0,
  ) {
    this.crowd.limb(
      this.world(from, place, this.a, dxa, dya),
      ra * place.size,
      this.world(to, place, this.b, dxb, dyb),
      rb * place.size,
      color,
    );
  }

  draw(place: Place) {
    if (place.size < 0.01) return;
    for (const i of [0, 1] as const) {
      const s = 1 - i * 2;
      this.part(place, this.hip[i], 0.082, this.knee[i], 0.056);
      this.part(place, this.knee[i], 0.055, this.ankle[i], 0.033);
      this.part(place, this.ankle[i], 0.037, this.toe[i], 0.03);
      this.part(place, this.shoulder[i], 0.053, this.elbow[i], 0.039);
      this.part(place, this.elbow[i], 0.038, this.hand[i], 0.026);
      this.part(place, this.hand[i], 0.036, this.hand[i], 0.036);
      // Slope from the neck down to the shoulder.
      this.part(place, this.chest, 0.05, this.shoulder[i], 0.052, place.color, s * 0.02, 0.075, -s * 0.02, 0.004);
    }
    // Ribcage, waist and hips blend into one smooth torso.
    this.part(place, this.chest, 0.104, this.chest, 0.104, place.color, -0.088, -0.075, 0.088, -0.075);
    this.part(place, this.chest, 0.128, this.pelvis, 0.106, place.color, 0, -0.11, 0, 0.1);
    this.part(place, this.hip[0], 0.092, this.hip[1], 0.092);
    this.part(place, this.chest, 0.052, this.head, 0.046, place.color, 0, 0.03, 0, -0.02);
    this.part(place, this.head, 0.077, this.head, 0.093, place.color, 0, -0.018, 0, 0.034);
  }

  /** A dumbbell held in one hand. */
  dumbbell(place: Place, i: 0 | 1, color: Color) {
    this.part(place, this.hand[i], 0.05, this.hand[i], 0.05, color, -0.1, 0, -0.07, 0);
    this.part(place, this.hand[i], 0.05, this.hand[i], 0.05, color, 0.07, 0, 0.1, 0);
  }
}

/** Walks a polyline of floor points; t runs 0 to 1 along its full length. */
export class Route {
  private readonly lengths: number[] = [0];
  readonly length: number;

  constructor(private readonly points: Array<[number, number]>) {
    for (let i = 1; i < points.length; i++) {
      this.lengths.push(
        this.lengths[i - 1] +
          Math.hypot(
            points[i][0] - points[i - 1][0],
            points[i][1] - points[i - 1][1],
          ),
      );
    }
    this.length = this.lengths[this.lengths.length - 1];
  }

  at(t: number) {
    const d = clamp(t) * this.length;
    let i = 1;
    while (i < this.points.length - 1 && this.lengths[i] < d) i++;
    const [ax, az] = this.points[i - 1];
    const [bx, bz] = this.points[i];
    const k = (d - this.lengths[i - 1]) / (this.lengths[i] - this.lengths[i - 1]);
    return { x: lerp(ax, bx, k), z: lerp(az, bz, k), distance: d };
  }
}
