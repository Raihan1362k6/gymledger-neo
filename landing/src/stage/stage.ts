import {
  AdditiveBlending,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NeutralToneMapping,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { createBook } from "./book";
import { Cast, clearing } from "./cast";
import { createGym, MONITOR, setPop } from "./gym";
import { createMaterials } from "./kit";
import { clamp, easeInOut, easeOutBack, lerp, ramp, smooth } from "./math";
import { closedShot, filmShots, mix, type Shot } from "./shots";
import { BOARD, GYM_SCALE, paperHeight } from "./sizes";
import {
  contactShadows,
  coverArt,
  type Faces,
  haloArt,
  leatherGrain,
  ledgerPage,
  pageEdges,
  receiptArt,
  tableArt,
} from "./textures";

const BACKGROUND = "#04070a";
const FOV = 26;
/** Transitions in the film: wide, gate, desk, floor, screen. */
const LAST = 4;
/** Seconds from first frame until the whole gym is standing. */
const INTRO = 3.3;
/** Most pixels drawn per frame, so a 4K monitor costs no more than a laptop. */
const PIXEL_BUDGET = 3.6e6;

interface Options {
  film: HTMLElement;
  closing: HTMLElement;
  screenshot: string;
  /** Visitor asked for less motion: hold still and cut between shots. */
  calm: boolean;
}

/** Softboxes for reflections, rendered once into an environment map. */
function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  room.background = new Color("#0a100f");
  const panel = (
    w: number,
    h: number,
    at: [number, number, number],
    color: string,
    power: number,
  ) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(14, 7, [-6, 12, -8], "#fff4e2", 7);
  panel(3, 14, [13, 5, -3], "#d8fff0", 4);
  panel(3, 12, [-13, 4, 4], "#e6f2ff", 2.4);
  panel(16, 5, [2, 7, 13], "#f4fff9", 1.3);
  const generator = new PMREMGenerator(renderer);
  const map = generator.fromScene(room, 0.03).texture;
  generator.dispose();
  room.traverse((item) => {
    if (item instanceof Mesh) {
      item.geometry.dispose();
      item.material.dispose();
    }
  });
  return map;
}

async function brandFaces(): Promise<Faces> {
  const style = getComputedStyle(document.documentElement);
  const [rupee, sora, jetbrains] = ["--font-rupee", "--font-sora", "--font-jetbrains"].map(
    (name) => style.getPropertyValue(name) || "sans-serif",
  );
  // Canvas text needs the fonts loaded first. Each family is asked for alone,
  // because one missing fallback would otherwise reject the whole request.
  const first = (stack: string) => stack.split(",")[0];
  await Promise.race([
    Promise.allSettled([
      document.fonts.load(`600 40px ${first(sora)}`),
      document.fonts.load(`500 40px ${first(jetbrains)}`),
      document.fonts.load(`500 40px ${first(rupee)}`, "₹"),
    ]),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  return { display: `${rupee}, ${sora}`, mono: `${rupee}, ${jetbrains}` };
}

/** Hands the main thread back, so scrolling never waits for setup work. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

function release(root: Object3D) {
  root.traverse((item) => {
    if (!(item instanceof Mesh || item instanceof Sprite)) return;
    item.geometry.dispose();
    for (const material of [item.material].flat()) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

/** Builds the scene inside host. Throws when WebGL is not available. */
export async function createStage(host: HTMLElement, options: Options) {
  const { film, closing, calm } = options;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;

  const canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(BACKGROUND);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const faces = await brandFaces();

  const scene = new Scene();
  const fog = new Fog(BACKGROUND, 40, 75);
  scene.fog = fog;
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(FOV, 1, 0.3, 120);

  /* ---------- Set ---------- */

  const materials = createMaterials();
  const screenshot = await new TextureLoader().loadAsync(options.screenshot);
  screenshot.colorSpace = SRGBColorSpace;
  screenshot.anisotropy = 8;

  await breathe();
  const receipt = receiptArt(faces);
  const gym = createGym(materials, { receipt, screen: screenshot });
  await breathe();
  const cast = new Cast(gym);
  gym.root.add(cast.crowd.mesh);

  const pageWidth = small ? 1024 : 1536;
  const cover = coverArt(faces);
  await breathe();
  const left = ledgerPage("left", pageWidth, faces);
  await breathe();
  const right = ledgerPage("right", pageWidth, faces);
  await breathe();
  const book = createBook({
    left,
    right,
    leftShade: contactShadows("left", gym.footprints),
    rightShade: contactShadows("right", gym.footprints),
    edges: pageEdges(),
    grain: leatherGrain(),
    cover: cover.paint,
    relief: cover.relief,
  });
  scene.add(book.root, gym.root);

  // Upload the large textures one by one instead of all in the first frame.
  for (const map of [left, right, cover.paint, cover.relief, receipt, screenshot]) {
    await breathe();
    renderer.initTexture(map);
  }

  const table = new Mesh(
    new PlaneGeometry(64, 64),
    new MeshLambertMaterial({ map: tableArt(), emissive: BACKGROUND }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -BOARD - 0.004;
  table.receiveShadow = true;
  scene.add(table);

  /* ---------- Light ---------- */

  const key = new DirectionalLight("#fff3e2", 3.7);
  key.position.set(-9, 15, -7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1536 : 2048);
  key.shadow.radius = 3.2;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.022;
  Object.assign(key.shadow.camera, {
    left: -12.5,
    right: 12.5,
    top: 10.5,
    bottom: -10.5,
    near: 4,
    far: 36,
  });
  const sky = new HemisphereLight("#e9fff5", "#1b2a24", 0.55);
  const deskGlow = new PointLight("#3b82f6", 2.4, 4.5, 1.7);
  deskGlow.position.set(3.75, 1.55, -0.35);
  // Soft front light, so faces and the receipt are readable against the key.
  const fill = new DirectionalLight("#eafff6", 0.9);
  fill.position.set(5, 7, 14);
  scene.add(key, sky, deskGlow, fill);

  const haloMap = haloArt();
  const halos = [
    { at: [6.48, 2.0, -1.5], size: 2.4, lane: 0 },
    { at: [7.72, 2.0, -1.5], size: 2.4, lane: 1 },
  ].map(({ at, size, lane }) => {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: haloMap,
        color: gym.lanes[lane].color,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    );
    sprite.position.set(at[0], at[1], at[2]);
    sprite.scale.setScalar(size);
    scene.add(sprite);
    return { sprite, lane };
  });

  /* ---------- Viewport ---------- */

  const view = { w: 1, h: 1, ratio: 1 };
  const spans = { film: 0, filmEnd: 0, closing: 0, closingEnd: 0 };
  let shots: Shot[] = [];
  let shut: Shot;
  /** Share of the ideal resolution in use. Slow devices bring it down. */
  let share = 1;

  const measure = () => {
    const y = window.scrollY;
    const a = film.getBoundingClientRect();
    const b = closing.getBoundingClientRect();
    spans.film = a.top + y;
    spans.filmEnd = a.bottom + y;
    spans.closing = b.top + y;
    spans.closingEnd = b.bottom + y;
  };

  const sharpen = () => {
    const ideal = Math.min(
      window.devicePixelRatio || 1,
      small ? 1.6 : 1.75,
      Math.sqrt(PIXEL_BUDGET / (view.w * view.h)),
    );
    renderer.setPixelRatio(Math.max(0.6, ideal * share));
    renderer.setSize(view.w, view.h, false);
  };

  const resize = () => {
    view.w = host.clientWidth || 1;
    view.h = host.clientHeight || 1;
    view.ratio = view.w / view.h;
    sharpen();
    camera.aspect = view.ratio;

    // Last shot: square on to the front desk monitor, sized to fit the screen.
    const w = MONITOR.w * GYM_SCALE;
    const h = MONITOR.h * GYM_SCALE;
    const needed = Math.max(h / 0.68, w / view.ratio / 0.94);
    shots = filmShots(view.ratio);
    shots.push({
      x: 3.75 + MONITOR.x * GYM_SCALE,
      y: paperHeight(3.75) + MONITOR.y * GYM_SCALE,
      z: -1.55 + MONITOR.z * GYM_SCALE,
      around: 0,
      above: -MONITOR.tilt,
      distance: needed / 2 / Math.tan((FOV * Math.PI) / 360),
      lift: view.ratio < 1 ? 0.12 : 0.05,
      day: 0.75,
    });
    shut = closedShot(view.ratio);
    measure();
  };

  /* ---------- Per-frame state ---------- */

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const position = new Vector3();
  let intro = window.scrollY > window.innerHeight * 0.4 || calm ? INTRO : 0;
  let time = 0;
  let film_ = 0;
  let closing_ = 0;
  let first = true;

  const frame = (shot: Shot, closeUp: number) => {
    const sway = lerp(0.055, 0.02, closeUp);
    const around = shot.around + pointer.x * sway;
    const above = shot.above + pointer.y * sway * 0.5;
    position.set(
      shot.x + shot.distance * Math.sin(around) * Math.cos(above),
      shot.y + shot.distance * Math.sin(above),
      shot.z + shot.distance * Math.cos(around) * Math.cos(above),
    );
    camera.position.copy(position);
    fog.near = shot.distance + 9;
    fog.far = shot.distance + 38;
    camera.lookAt(shot.x, shot.y, shot.z);
    camera.setViewOffset(view.w, view.h, 0, shot.lift * view.h, view.w, view.h);
  };

  /** Moves everything on by some seconds. True while a move is unfinished. */
  const update = (seconds: number) => {
    const dt = Math.min(seconds, 0.25);
    const y = window.scrollY;
    const filmLength = Math.max(1, spans.filmEnd - spans.film - view.h);
    const filmTarget = clamp((y - spans.film) / filmLength) * LAST;
    const closingTarget = clamp(
      (y + view.h - spans.closing) / Math.max(1, spans.closingEnd - spans.closing),
    );
    const follow = first || calm ? 1 : 1 - Math.exp(-dt * 6.5);
    film_ += (filmTarget - film_) * follow;
    closing_ += (closingTarget - closing_) * follow;
    first = false;

    const ease = calm ? 1 : 1 - Math.exp(-dt * 3.2);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    if (!calm) {
      time += Math.min(dt, 0.06);
      // Real time, so the opening takes as long on a slow machine as a fast one.
      intro = Math.min(INTRO, intro + Math.min(seconds, 1));
    }

    const night = y + view.h > spans.closing + 2;
    let shot: Shot;
    let open: number;
    let pop: (order: number) => number;

    if (night) {
      const c = closing_;
      open = 1 - easeInOut(ramp(c, 0.36, 0.82));
      pop = (delay) => 1 - smooth(ramp(c, 0.1 + delay * 0.16, 0.26 + delay * 0.16));
      shot = mix({ ...shots[0], day: 0.6 }, shut, smooth(ramp(c, 0.12, 0.85)));
      cast.update(time, 0, (order) => pop(order / 9), dt);
    } else {
      const i = Math.min(LAST - 1, Math.floor(film_));
      const step = film_ - i;
      const travel = calm ? Math.round(step) : smooth(ramp(step, 0.14, 0.86));
      shot = mix(shots[i], shots[i + 1], travel);
      open = easeInOut(ramp(intro, 0.3, 1.65));
      pop = (delay) => easeOutBack(ramp(intro, 1.25 + delay, 1.95 + delay));
      if (intro < INTRO) {
        const settle = 1 - smooth(ramp(intro, 0, 2.6));
        shot = { ...shot, distance: shot.distance * (1 - settle * 0.12) };
      }
      cast.update(time, film_, (order) => pop(0.15 + order * 0.08), dt);
    }

    book.setOpen(open);
    const cleared = night ? 0 : clearing(film_);
    for (const piece of gym.pieces) {
      setPop(piece, pop(piece.delay) * (piece.yields ? 1 - cleared : 1));
    }
    const standing = clamp(pop(0.5));
    book.setShade(standing);

    const printed = night ? 0.1 : lerp(0.1, 0.8, smooth(ramp(film_, 1.66, 1.9)));
    gym.receipt.update(lerp(printed, 0.12, cleared), time);

    const lights = ramp(intro, 0, 0.8) * shot.day;
    key.intensity = 3.7 * lights;
    sky.intensity = 0.55 * lights;
    fill.intensity = 0.9 * lights;
    scene.environmentIntensity = lerp(0.3, 0.62, lights) * ramp(intro, 0, 0.7);
    scene.environmentRotation.y = pointer.x * 0.35 - (night ? closing_ * 1.05 : 0);
    deskGlow.intensity = 2.4 * standing;
    for (const { sprite, lane } of halos) {
      sprite.material.opacity = 0.3 * standing;
      sprite.material.color.copy(gym.lanes[lane].color);
    }

    frame(shot, night ? 0.4 : clamp(film_));
    return (
      intro < INTRO ||
      Math.abs(filmTarget - film_) > 0.001 ||
      Math.abs(closingTarget - closing_) > 0.001
    );
  };

  /* ---------- Loop ---------- */

  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  const samples: number[] = [];
  let sampled = 0;
  let before = 0;
  let previous = 1;
  let settled = false;
  /** Last resort without a graphics chip: draw only while something moves. */
  let resting = false;
  let polish = 0;
  let polished = false;
  let shadowEvery = small ? 2 : 1;
  let ticks = 0;

  const onScreen = () =>
    window.scrollY < spans.filmEnd ||
    window.scrollY + view.h > spans.closing;

  /** Trades resolution, then shadow rate, for a steady frame rate. */
  const govern = (ms: number) => {
    if (settled || ticks < 3) return;
    samples.push(ms);
    sampled += ms;
    if (samples.length < 5 || (samples.length < 40 && sampled < 2500)) return;
    // The median shrugs off single hiccups that would skew an average.
    const typical = samples.sort((a, b) => a - b)[samples.length >> 1];
    samples.length = 0;
    sampled = 0;

    if (before && typical > before * 0.92) {
      // Fewer pixels changed nothing, so something else sets the pace: a power
      // saver capping the display, for one. Go back to the sharper picture.
      share = previous;
      shadowEvery = Math.max(2, shadowEvery);
      settled = true;
      resting = typical > 90;
      sharpen();
      return;
    }
    before = 0;
    if (typical < 21) return;
    if (share > 0.5) {
      before = typical;
      previous = share;
      const cut = typical > 80 ? 0.5 : typical > 34 ? 0.66 : 0.82;
      share = Math.max(0.5, share * cut);
      sharpen();
    } else if (shadowEvery < 4) {
      shadowEvery = 4;
    } else {
      settled = true;
      resting = typical > 90;
    }
  };

  /** One sharp frame for a resting picture, once nobody is scrolling. */
  const sharpenAtRest = () => {
    const working = share;
    share = 1;
    sharpen();
    share = working;
    polished = true;
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  };

  const draw = (now: number) => {
    raf = 0;
    if (polished) {
      polished = false;
      sharpen();
    }
    const ms = last ? now - last : 16;
    last = now;
    const moving = update(ms / 1000);
    renderer.shadowMap.needsUpdate =
      intro < INTRO || ticks % shadowEvery === 0;
    ticks += 1;
    renderer.render(scene, camera);
    if (calm) return;
    govern(ms);
    if (moving || !resting) return request();
    last = 0;
    polish = window.setTimeout(sharpenAtRest, 400);
  };

  function request() {
    if (raf || disposed || !visible) return;
    if (!onScreen()) {
      last = 0;
      return;
    }
    window.clearTimeout(polish);
    raf = requestAnimationFrame(draw);
  }

  const onScroll = () => request();
  const onResize = () => {
    // Phones fire this whenever the address bar moves. Resizing the canvas
    // clears it, so only do that when its own size really changed.
    if (host.clientWidth === view.w && host.clientHeight === view.h) measure();
    else resize();
    request();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    pointer.tx = (event.clientX / view.w) * 2 - 1;
    pointer.ty = (event.clientY / view.h) * 2 - 1;
  };
  const onVisibility = () => {
    visible = !document.hidden;
    last = 0;
    request();
  };

  resize();
  update(0);
  await renderer.compileAsync(scene, camera);
  host.append(canvas);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);

  const layout = new ResizeObserver(() => {
    measure();
    request();
  });
  layout.observe(document.body);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  if (!calm) window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  request();

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(polish);
    layout.disconnect();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPointer);
    document.removeEventListener("visibilitychange", onVisibility);
    release(scene);
    scene.environment?.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
