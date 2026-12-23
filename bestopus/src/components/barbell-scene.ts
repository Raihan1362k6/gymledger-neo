import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  RepeatWrapping,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { EMBLEM_KG, PLATES } from "@/lib/site";

/*
 * One unit is the radius of a 25 kg plate (225 mm), so the bar keeps its real
 * proportions. The bar runs along X and the camera watches the +X end.
 */
const BG = 0x04070a;
const NEON = new Color(0x3dffa2);
const NEON_OFF = new Color(0x15241e);
const HALF_SHAFT = 2.9;
const COLLAR_W = 0.13;
const SLEEVE = 1.85;
/** A long lens keeps the bar's end from ballooning towards the headline. */
const LENS = 25;
const LENS_PULL = 1.42;
const SLEEVE_END = HALF_SHAFT + COLLAR_W + SLEEVE;

const SIZES = [
  { r: 1, t: 0.2 },
  { r: 0.87, t: 0.18 },
  { r: 0.75, t: 0.16 },
  { r: 0.63, t: 0.14 },
  { r: 0.52, t: 0.12 },
  { r: 0.42, t: 0.1 },
  { r: 0.36, t: 0.085 },
];

type Key = { p: number; pos: Vector3; target: Vector3; shiftX: number; shiftY: number };
const key = (
  p: number,
  pos: [number, number, number],
  target: [number, number, number],
  shiftX: number,
  shiftY: number,
): Key => ({ p, pos: new Vector3(...pos), target: new Vector3(...target), shiftX, shiftY });

const WIDE_KEYS = [
  key(0, [6.95, 1.62, -2.2], [3.25, 0.96, 0], 0.255, -0.02),
  key(1, [7.0, 1.9, -2.6], [3.5, 1.0, 0], 0.22, 0),
  key(2, [6.9, 1.25, -2.9], [3.55, 1.0, 0], 0.22, 0),
  key(3, [6.8, 1.75, -2.3], [3.65, 0.98, 0], 0.22, 0),
  key(4, [6.9, 1.35, -2.6], [3.75, 0.98, 0], 0.2, 0),
  key(5, [6.8, 1.65, -2.1], [3.85, 0.98, 0], 0.2, 0),
  key(6, [6.85, 1.35, -1.9], [3.9, 0.98, 0], 0.19, 0),
  key(7, [0.9, 1.75, -9.9], [0, 1.45, 0], 0, 0.11),
];

const TALL_KEYS = [
  key(0, [6.3, 1.5, -2.2], [3.25, 0.98, 0], 0, 0.21),
  key(1, [7.0, 1.9, -2.6], [3.5, 1.0, 0], 0, 0.2),
  key(2, [6.9, 1.3, -2.6], [3.55, 1.0, 0], 0, 0.2),
  key(3, [6.8, 1.75, -2.1], [3.65, 0.98, 0], 0, 0.2),
  key(4, [6.5, 1.3, -2.2], [3.75, 0.98, 0], 0, 0.2),
  key(5, [6.4, 1.6, -1.8], [3.85, 0.98, 0], 0, 0.2),
  key(6, [6.2, 1.3, -1.7], [3.9, 0.98, 0], 0, 0.2),
  key(7, [9.9, 3.2, -4.0], [0.4, 1.5, 0], 0, 0.15),
];

const smooth = (a: number, b: number, v: number) => MathUtils.smoothstep(v, a, b);

function canvas2d(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** Pitted cast-iron grain, reused as bump and roughness. */
function ironTexture() {
  const { canvas, ctx } = canvas2d(256);
  ctx.fillStyle = "#9a9a9a";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const shade = 90 + Math.random() * 130;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.5)`;
    const s = 0.6 + Math.random() * 2.1;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, s, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(12, 4);
  return texture;
}

function knurlTexture() {
  const { canvas, ctx } = canvas2d(64);
  ctx.fillStyle = "#777";
  ctx.fillRect(0, 0, 64, 64);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#fff";
  for (let i = -64; i <= 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.moveTo(i + 64, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(5, 60);
  return texture;
}

/** Raised, chalk-painted lettering set around the plate face. */
function faceTexture(size: number, top: string, bottom: string, radius: number, height: number) {
  const { canvas, ctx } = canvas2d(size);
  const c = size / 2;
  const px = height * c;
  ctx.font = `800 ${px}px "Sora Variable", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const arc = (text: string, r: number, flip: boolean) => {
    const gap = px * 0.13;
    const widths = [...text].map((ch) => ctx.measureText(ch).width + gap);
    const total = widths.reduce((a, b) => a + b, 0);
    let run = -total / 2;
    [...text].forEach((ch, i) => {
      const angle = (run + widths[i] / 2) / (r * c);
      run += widths[i];
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate(flip ? -angle : angle);
      ctx.translate(0, flip ? r * c : -r * c);
      ctx.fillStyle = "rgba(0,0,0,0.85)";
      ctx.fillText(ch, px * 0.035, px * 0.06);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(ch, -px * 0.012, -px * 0.02);
      ctx.fillStyle = "#cfdad4";
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
    return total / (r * c);
  };

  const topSpan = arc(top, radius, false);
  const bottomSpan = arc(bottom, radius, true);

  // Cast bars filling the space between the two words.
  const room = Math.PI - topSpan / 2 - bottomSpan / 2;
  if (room > 0.35) {
    const mid = topSpan / 2 + room / 2;
    const half = Math.min(room / 2 - 0.13, 0.42);
    ctx.lineCap = "round";
    for (const side of [1, -1]) {
      const centre = -Math.PI / 2 + side * mid;
      for (const [offset, style] of [
        [px * 0.05, "rgba(0,0,0,0.8)"],
        [0, "#8fa098"],
      ] as const) {
        ctx.strokeStyle = style;
        ctx.lineWidth = px * 0.13;
        ctx.beginPath();
        ctx.arc(c, c + offset, radius * c, centre - half, centre + half);
        ctx.stroke();
      }
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Soft ring of light. This stands in for a bloom pass at a fraction of the cost. */
function glowTexture() {
  const { canvas, ctx } = canvas2d(512);
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.42, "rgba(255,255,255,0)");
  g.addColorStop(0.6, "rgba(255,255,255,0.1)");
  g.addColorStop(0.685, "rgba(255,255,255,0.62)");
  g.addColorStop(0.71, "rgba(255,255,255,0.62)");
  g.addColorStop(0.79, "rgba(255,255,255,0.13)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return new CanvasTexture(canvas);
}

function poolTexture() {
  const { canvas, ctx } = canvas2d(256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(120,200,165,0.34)");
  g.addColorStop(0.4, "rgba(80,150,125,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new CanvasTexture(canvas);
}

/** Doubles each corner of a profile so the lathe keeps crisp, bevelled edges. */
function bevel(points: [number, number][], eps = 0.007) {
  const out: Vector2[] = [];
  points.forEach((p, i) => {
    const here = new Vector2(...p);
    for (const next of [points[i - 1], points[i + 1]]) {
      if (!next) {
        out.push(here.clone());
        continue;
      }
      const dir = new Vector2(...next).sub(here);
      out.push(here.clone().add(dir.normalize().multiplyScalar(eps)));
    }
  });
  return out;
}

const HOLE = 0.115;
const hubOf = (r: number) => HOLE + 0.012 + r * 0.085;
const rimOf = (r: number) => r - (0.045 + r * 0.065);

function plateGeometry(r: number, t: number) {
  const h = t / 2;
  const web = h * 0.55;
  const hub = hubOf(r);
  const rim = rimOf(r);
  const slope = 0.02;
  const geometry = new LatheGeometry(
    bevel([
      [HOLE, -h],
      [hub, -h],
      [hub + slope, -web],
      [rim - slope, -web],
      [rim, -h],
      [r - 0.025, -h],
      [r, -h + 0.025],
      [r, h - 0.025],
      [r - 0.025, h],
      [rim, h],
      [rim - slope, web],
      [hub + slope, web],
      [hub, h],
      [HOLE, h],
      [HOLE, -h],
    ]),
    96,
  );
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

function studioEnvironment(renderer: WebGLRenderer) {
  const room = new Scene();
  const box = new BoxGeometry();
  const wall = new MeshBasicMaterial({ color: 0x05090b, side: BackSide });
  const shell = new Mesh(box, wall);
  shell.scale.setScalar(20);
  room.add(shell);
  const panel = (
    color: number,
    power: number,
    pos: [number, number, number],
    scale: [number, number, number],
  ) => {
    const mesh = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    room.add(mesh);
  };
  panel(0xf2fff8, 10, [1, 9, -2.5], [14, 0.2, 3]);
  panel(0xeef6ff, 5, [9, 3, -5], [0.2, 6, 1.6]);
  panel(0x3dffa2, 2.4, [-3, 0.5, 9], [6, 2, 0.2]);
  panel(0xdfeaf0, 1.5, [8, 2, 8], [3, 5, 0.2]);
  panel(0x9ec8ff, 2.2, [-9, 4, -3], [0.2, 5, 4]);
  panel(0xffffff, 5, [2, 5, -9.4], [14, 1.6, 0.2]);
  panel(0xcfdde2, 1.6, [2, -1, -9.4], [14, 1.4, 0.2]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.025);
  pmrem.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) (o.material as MeshBasicMaterial).dispose();
  });
  box.dispose();
  return target;
}

type PlateRig = {
  right: Group;
  left: Group;
  slot: number;
  ring: MeshBasicMaterial;
  glow: MeshBasicMaterial;
  landed: number;
};

export type BarbellScene = {
  setProgress(p: number): void;
  setPointer(x: number, y: number): void;
  spin(amount: number): void;
  resize(): void;
  setActive(active: boolean): void;
  dispose(): void;
};

export async function createBarbellScene(
  canvas: HTMLCanvasElement,
  options: { reducedMotion: boolean; onLoaded(count: number): void; onReady(): void },
): Promise<BarbellScene> {
  const { reducedMotion } = options;
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });

  // The engraving is drawn with the brand face, so wait for it (but never hang on it).
  await Promise.race([
    document.fonts.load('800 80px "Sora Variable"'),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]).catch(() => undefined);

  const scene = new Scene();
  scene.background = new Color(BG);
  const fog = new Fog(BG, 5, 14);
  scene.fog = fog;
  const environment = studioEnvironment(renderer);
  scene.environment = environment.texture;

  const camera = new PerspectiveCamera(LENS, 1, 0.1, 40);

  const keyLight = new DirectionalLight(0xf4fff9, 2.1);
  keyLight.position.set(7, 6, -5);
  const rimLight = new DirectionalLight(0x3dffa2, 0.9);
  rimLight.position.set(0, 3, 7);
  const liftLight = new DirectionalLight(0xe8fff4, 0);
  liftLight.position.set(0, 5, -8);
  scene.add(keyLight, rimLight, liftLight);

  const iron = ironTexture();
  const knurl = knurlTexture();
  const ironMaterial = new MeshStandardMaterial({
    color: 0x2b3033,
    metalness: 0.72,
    roughness: 0.92,
    roughnessMap: iron,
    bumpMap: iron,
    bumpScale: 1.4,
  });
  const steel = new MeshStandardMaterial({ color: 0xc3ccd0, metalness: 1, roughness: 0.22, envMapIntensity: 2 });
  const shaftSteel = new MeshStandardMaterial({
    color: 0xb4bdc1,
    metalness: 1,
    envMapIntensity: 1.8,
    roughness: 0.36,
    bumpMap: knurl,
    bumpScale: 1.1,
  });

  // --- Bar -----------------------------------------------------------------
  const rig = new Group();
  const cylinder = (r: number, length: number, x: number, material: MeshStandardMaterial) => {
    const geometry = new CylinderGeometry(r, r, length, 40, 1);
    geometry.rotateZ(-Math.PI / 2);
    const mesh = new Mesh(geometry, material);
    mesh.position.x = x;
    rig.add(mesh);
  };
  cylinder(0.062, HALF_SHAFT * 2, 0, shaftSteel);
  for (const side of [1, -1]) {
    cylinder(0.18, COLLAR_W, side * (HALF_SHAFT + COLLAR_W / 2), steel);
    cylinder(0.109, SLEEVE, side * (HALF_SHAFT + COLLAR_W + SLEEVE / 2), steel);
    cylinder(0.075, 0.02, side * (SLEEVE_END + 0.008), shaftSteel);
  }

  // --- Plates --------------------------------------------------------------
  const glowMap = glowTexture();
  const glowGeometry = new PlaneGeometry(1, 1);
  glowGeometry.rotateY(Math.PI / 2);
  const faces: Texture[] = [];
  const plates: PlateRig[] = [];
  let cursor = HALF_SHAFT + COLLAR_W;

  SIZES.forEach(({ r, t }, i) => {
    const slot = cursor + t / 2 + 0.006;
    cursor = slot + t / 2;
    const rim = rimOf(r);
    const hub = hubOf(r) + 0.02;
    const emblem = i === 0;
    const kg = emblem ? EMBLEM_KG : PLATES[i - 1].kg;
    const textRadius = (rim - 0.02 + hub) / 2;
    const textHeight = Math.min((rim - hub) * 0.5, 0.235);

    const face = faceTexture(
      i < 3 ? 1024 : 512,
      emblem ? "GYMLEDGER" : PLATES[i - 1].engraving,
      `${kg} KG`,
      textRadius / rim,
      (emblem ? 0.2 : textHeight * 0.8) / rim,
    );
    faces.push(face);

    const ring = new MeshBasicMaterial({ color: NEON_OFF.clone(), fog: true });
    const glow = new MeshBasicMaterial({
      map: glowMap,
      color: NEON,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const body = plateGeometry(r, t);
    const inlay = new TorusGeometry(rim - 0.024, 0.0095, 8, 120);
    inlay.rotateY(Math.PI / 2);
    const band = new TorusGeometry(r, 0.0075, 6, 120);
    band.rotateY(Math.PI / 2);
    const decalGeometry = new RingGeometry(hub, rim - 0.035, 96);
    // RingGeometry maps UVs to its own outer radius; rescale to the rim.
    const uv = decalGeometry.attributes.uv as BufferAttribute;
    const k = (rim - 0.035) / rim;
    for (let v = 0; v < uv.count; v++) {
      uv.setXY(v, (uv.getX(v) - 0.5) * k + 0.5, (uv.getY(v) - 0.5) * k + 0.5);
    }
    decalGeometry.rotateY(Math.PI / 2);
    const decal = new MeshStandardMaterial({
      map: face,
      transparent: true,
      metalness: 0.25,
      roughness: 0.55,
      depthWrite: false,
    });

    const web = (t / 2) * 0.55;
    const innerGlow = glow.clone();
    innerGlow.side = BackSide;
    innerGlow.opacity = 0.5;
    const build = (side: 1 | -1) => {
      const group = new Group();
      group.add(new Mesh(body, ironMaterial), new Mesh(band, ring));
      if (side === 1) {
        const inlayMesh = new Mesh(inlay, ring);
        inlayMesh.position.x = web + 0.006;
        const decalMesh = new Mesh(decalGeometry, decal);
        decalMesh.position.x = web + 0.003;
        decalMesh.renderOrder = 2;
        const glowMesh = new Mesh(glowGeometry, glow);
        glowMesh.position.x = t / 2 + 0.004;
        glowMesh.scale.setScalar((rim * 2) / 0.7);
        glowMesh.renderOrder = 3;
        group.add(inlayMesh, decalMesh, glowMesh);
      }
      if (emblem) {
        // The inner faces only show during the lift, when the bar is seen side-on.
        const inlayMesh = new Mesh(inlay, ring);
        inlayMesh.position.x = -side * (web + 0.006);
        const glowMesh = new Mesh(glowGeometry, side === 1 ? innerGlow : glow);
        glowMesh.position.x = -side * (t / 2 + 0.004);
        glowMesh.scale.setScalar((rim * 2) / 0.7);
        glowMesh.renderOrder = 3;
        group.add(inlayMesh, glowMesh);
      }
      group.position.x = side * slot;
      rig.add(group);
      return group;
    };
    plates.push({ right: build(1), left: build(-1), slot, ring, glow, landed: 0 });
  });

  scene.add(rig);

  // --- Floor and its reflection ---------------------------------------------
  // The reflection is the same geometry drawn upside down beneath a dark sheet,
  // which avoids a second render pass.
  const mirrorRoot = new Group();
  mirrorRoot.scale.y = -1;
  const mirror = rig.clone(true);
  mirrorRoot.add(mirror);
  mirror.traverse((o) => {
    if (o.renderOrder > 0) o.renderOrder = -1;
  });
  scene.add(mirrorRoot);
  const mirrorOf = new Map<Object3D, Object3D>();
  rig.children.forEach((child, i) => mirrorOf.set(child, mirror.children[i]));

  const floorGeometry = new PlaneGeometry(60, 60);
  floorGeometry.rotateX(-Math.PI / 2);
  const floor = new Mesh(
    floorGeometry,
    new MeshBasicMaterial({ color: BG, transparent: true, opacity: 0.86, depthWrite: false }),
  );
  floor.renderOrder = 0;
  const poolGeometry = new PlaneGeometry(9, 7);
  poolGeometry.rotateX(-Math.PI / 2);
  const pool = new Mesh(
    poolGeometry,
    new MeshBasicMaterial({
      map: poolTexture(),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  pool.position.set(3.4, 0.002, 0);
  pool.renderOrder = 1;
  scene.add(floor, pool);

  // --- Chalk in the air (animated on the GPU) -------------------------------
  const COUNT = 170;
  const seeds = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    seeds[i * 3] = 1 + Math.random() * 6;
    seeds[i * 3 + 1] = Math.random() * 3.2;
    seeds[i * 3 + 2] = -3 + Math.random() * 5;
  }
  const chalkGeometry = new BufferGeometry();
  chalkGeometry.setAttribute("position", new BufferAttribute(seeds, 3));
  const chalkMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: `
      uniform float uTime; uniform float uScale; varying float vA;
      void main() {
        vec3 p = position;
        float s = fract(position.x * 7.13 + position.z * 3.7);
        p.y = mod(p.y + uTime * (0.03 + s * 0.05), 3.2);
        p.x += sin(uTime * 0.25 + s * 20.0) * 0.14;
        p.z += cos(uTime * 0.2 + s * 31.0) * 0.14;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uScale * (0.007 + s * 0.012) / -mv.z, 14.0);
        vA = (0.12 + s * 0.3) * smoothstep(0.0, 0.4, p.y) * smoothstep(3.2, 2.4, p.y);
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(0.82, 1.0, 0.92, vA * smoothstep(0.5, 0.05, d));
      }`,
  });
  const chalk = new Points(chalkGeometry, chalkMaterial);
  chalk.frustumCulled = false;
  chalk.renderOrder = 4;
  scene.add(chalk);

  // Upload everything now so no plate stutters the first time it appears.
  faces.forEach((face) => renderer.initTexture(face));

  // --- Frame state -----------------------------------------------------------
  let width = 1;
  let height = 1;
  let maxRatio = 1;
  let ratio = 1;
  let keys = WIDE_KEYS;
  let pull = 1;
  let target = 0;
  let progress = 0;
  let intro = reducedMotion ? 1 : 0;
  let time = 0;
  let spinVelocity = 0;
  let spinAngle = 0;
  let loaded = -1;
  let frame = 0;
  let last = 0;
  let active = false;
  let ready = false;
  let disposed = false;
  let slowFrames = 0;
  let sampled = 0;
  const pointer = new Vector2();
  const pointerNow = new Vector2();
  const position = new Vector3();
  const lookAt = new Vector3();
  const offset = new Vector3();

  const sync = (group: Object3D) => {
    const twin = mirrorOf.get(group)!;
    twin.position.copy(group.position);
    twin.rotation.copy(group.rotation);
    twin.visible = group.visible;
  };

  const pose = (dt: number) => {
    const p = progress;
    const premium = smooth(0.4, 6.4, p);
    ironMaterial.roughness = MathUtils.lerp(0.92, 0.42, premium);
    ironMaterial.metalness = MathUtils.lerp(0.72, 0.96, premium);
    ironMaterial.bumpScale = MathUtils.lerp(1.4, 0.12, premium);

    let count = 0;
    plates.forEach((plate, i) => {
      // The emblem is already on the bar; the rest land just before their text centres.
      const a = i === 0 ? 1 : MathUtils.clamp((p - (i - 0.82)) / 0.62, 0, 1);
      const drop = 1 - Math.pow(1 - MathUtils.clamp(a / 0.5, 0, 1), 2);
      const slide = smooth(0.5, 1, a);
      const landedNow = a >= 0.985;
      if (landedNow) count = i;
      const shown = a > 0;
      plate.right.visible = plate.left.visible = shown;
      if (shown) {
        const x = MathUtils.lerp(SLEEVE_END + 0.22, plate.slot, slide);
        const y = (1 - drop) * 3.4;
        const twist = (1 - slide) * (i % 2 ? 2.2 : -2.2);
        plate.right.position.set(x, y, 0);
        plate.left.position.set(-x, y, 0);
        plate.right.rotation.x = twist + (i === 0 ? spinAngle : 0);
        plate.left.rotation.x = twist;
      }

      // Rings strike like a tube light, then settle.
      plate.landed = landedNow
        ? Math.min(plate.landed + dt * 1.7, 1)
        : Math.max(plate.landed - dt * 5, 0);
      const l = i === 0 ? intro * 1.1 : plate.landed;
      const flash = reducedMotion ? 0 : Math.sin(Math.min(l, 1) * Math.PI) * 0.9;
      const lit = smooth(0.05, 0.35, l);
      // Earlier plates dim a little so the newest one leads; the lift lights them all.
      const lead = i === Math.round(MathUtils.clamp(p, 0, 6)) ? 1 : 0.5;
      const level = lit * Math.max(lead, smooth(6.3, 6.9, p));
      plate.ring.color.copy(NEON_OFF).lerp(NEON, level).multiplyScalar(1 + flash * 0.4);
      plate.glow.opacity = level * 0.5 + flash * 0.35;
      sync(plate.right);
      sync(plate.left);
    });
    if (count !== loaded) {
      loaded = count;
      options.onLoaded(count);
    }

    const lift = smooth(6.45, 7, p);
    rig.position.y = mirror.position.y = 1 + lift * 0.75;
    liftLight.intensity = lift * 3.2;
    pool.material.opacity = 0.55 + lift * 0.45;
    pool.position.x = 3.4 * (1 - lift);
    pool.scale.x = 1 + lift * 0.8;

    const at = MathUtils.clamp(p, 0, 7);
    const index = Math.min(Math.floor(at), 6);
    const a = keys[index];
    const b = keys[index + 1];
    const mix = smooth(0, 1, at - index);
    position.lerpVectors(a.pos, b.pos, mix);
    lookAt.lerpVectors(a.target, b.target, mix);
    // Swing around the bar rather than cutting through it on the way to the lift.
    const enter = 1 - Math.pow(1 - intro, 3);
    offset.subVectors(position, lookAt).multiplyScalar(LENS_PULL * pull * (1.3 - 0.3 * enter));
    offset.y += pointerNow.y * 0.3 + (1 - enter) * 0.5;
    offset.applyAxisAngle(camera.up, pointerNow.x * 0.09 + (1 - enter) * 0.35);
    camera.position.addVectors(lookAt, offset);
    camera.position.y = Math.max(camera.position.y, 0.3);
    camera.lookAt(lookAt);
    const distance = offset.length();
    fog.near = distance + 0.8;
    fog.far = distance + 8.5 + lift * 8;
    fog.near += lift * 4;

    const shiftX = MathUtils.lerp(a.shiftX, b.shiftX, mix);
    const shiftY = MathUtils.lerp(a.shiftY, b.shiftY, mix);
    camera.setViewOffset(width, height, -shiftX * width, shiftY * height, width, height);
  };

  const applyRatio = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    chalkMaterial.uniforms.uScale.value = height * ratio * 2.2;
  };

  const render = (dt: number) => {
    pose(dt);
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      options.onReady();
    }
  };

  const tick = (now: number) => {
    frame = 0;
    if (!active || disposed) return;
    const raw = last ? now - last : 16;
    last = now;
    const dt = Math.min(raw / 1000, 0.05);

    // Step the resolution down if this device cannot hold its frame rate.
    if (raw < 200) {
      sampled++;
      if (raw > 21) slowFrames++;
      if (sampled === 50) {
        if (slowFrames > 20 && ratio > 0.7) {
          ratio = Math.max(ratio * 0.82, 0.7);
          applyRatio();
        }
        sampled = slowFrames = 0;
      }
    }

    time += dt;
    chalkMaterial.uniforms.uTime.value = time;
    intro = Math.min(intro + dt / 1.7, 1);
    progress += (target - progress) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - progress) < 0.0004) progress = target;
    pointerNow.lerp(pointer, 1 - Math.exp(-dt * 4));
    spinVelocity *= Math.exp(-dt * 1.4);
    // The idle turn fades as loading starts, so the engraving stays readable.
    spinAngle += (spinVelocity - 0.07 * (1 - smooth(0, 0.6, progress))) * dt;
    render(dt);
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (disposed || frame) return;
    if (reducedMotion) {
      progress = target;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (active && !disposed) render(1);
      });
      return;
    }
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const box = canvas.parentElement!.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = Math.round(box.width);
    height = Math.round(box.height);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    keys = aspect < 0.95 ? TALL_KEYS : WIDE_KEYS;
    pull = aspect < 0.95 ? Math.max(0.86 / aspect, 1.15) : Math.max(1.6 / aspect, 1);
    const cap = Math.min(window.devicePixelRatio || 1, 1.6);
    ratio = maxRatio === cap ? Math.min(ratio, cap) : cap;
    maxRatio = cap;
    applyRatio();
    if (active) start();
  };

  ratio = maxRatio = Math.min(window.devicePixelRatio || 1, 1.6);
  resize();
  pose(0);
  await renderer.compileAsync(scene, camera).catch(() => undefined);

  return {
    setProgress(p) {
      target = p;
      if (reducedMotion && active) start();
    },
    setPointer(x, y) {
      if (!reducedMotion) pointer.set(x, y);
    },
    spin(amount) {
      spinVelocity = MathUtils.clamp(spinVelocity + amount, -14, 14);
    },
    resize,
    setActive(next) {
      if (next === active) return;
      active = next;
      if (active) start();
      else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    dispose() {
      disposed = true;
      active = false;
      if (frame) cancelAnimationFrame(frame);
      const seen = new Set<{ dispose(): void }>();
      scene.traverse((o) => {
        if (o instanceof Mesh || o instanceof Points) {
          seen.add(o.geometry);
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            seen.add(m);
            if (m.map) seen.add(m.map);
          }
        }
      });
      seen.forEach((item) => item.dispose());
      iron.dispose();
      knurl.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
