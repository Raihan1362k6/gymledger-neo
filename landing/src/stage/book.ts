import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BLOCK, BOARD, LIP, PAGE_D, PAGE_W, paperHeight } from "./sizes";

type Side = 1 | -1;

export interface BookTextures {
  left: Texture;
  right: Texture;
  leftShade: Texture;
  rightShade: Texture;
  edges: Texture;
  grain: Texture;
  cover: Texture;
  relief: Texture;
}

const COLUMNS = 56;
const columnX = (i: number) => PAGE_W * (i / COLUMNS) ** 1.7;

/** The curved top sheet: it dips into the spine and settles flat outwards. */
function pageSurface(side: Side, raise = 0) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= COLUMNS; i++) {
    const x = columnX(i);
    const y = paperHeight(x) + raise;
    const u = side === 1 ? x / PAGE_W : 1 - x / PAGE_W;
    positions.push(side * x, y, -PAGE_D / 2, side * x, y, PAGE_D / 2);
    uvs.push(u, 1, u, 0);
    if (i === COLUMNS) continue;
    const a = i * 2;
    if (side === 1) index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    else index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The three visible sides of a stack of pages. */
function pageStack(side: Side) {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const quad = (points: number[][], normal: number[], uv: number[][]) => {
    const [a, b, c] = points;
    const ab = b.map((v, k) => v - a[k]);
    const ac = c.map((v, k) => v - a[k]);
    const facing =
      (ab[1] * ac[2] - ab[2] * ac[1]) * normal[0] +
      (ab[2] * ac[0] - ab[0] * ac[2]) * normal[1] +
      (ab[0] * ac[1] - ab[1] * ac[0]) * normal[2];
    const order = facing > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) {
      positions.push(...points[k]);
      normals.push(...normal);
      uvs.push(...uv[k]);
    }
  };

  for (const z of [PAGE_D / 2, -PAGE_D / 2]) {
    for (let i = 0; i < COLUMNS; i++) {
      const [x0, x1] = [columnX(i), columnX(i + 1)];
      const [h0, h1] = [paperHeight(x0), paperHeight(x1)];
      quad(
        [
          [side * x0, 0, z],
          [side * x1, 0, z],
          [side * x1, h1, z],
          [side * x0, h0, z],
        ],
        [0, 0, Math.sign(z)],
        [
          [x0, 0],
          [x1, 0],
          [x1, 1],
          [x0, 1],
        ],
      );
    }
  }
  const h = paperHeight(PAGE_W);
  quad(
    [
      [side * PAGE_W, 0, -PAGE_D / 2],
      [side * PAGE_W, 0, PAGE_D / 2],
      [side * PAGE_W, h, PAGE_D / 2],
      [side * PAGE_W, h, -PAGE_D / 2],
    ],
    [side, 0, 0],
    [
      [0, 0],
      [4, 0],
      [4, 1],
      [0, 1],
    ],
  );

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(normals), 3),
  );
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  return geometry;
}

/** A leather-covered board whose grain keeps one scale on every face. */
function board(w: number, h: number, d: number) {
  const geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.45);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    uv.setXY(
      i,
      (position.getX(i) + position.getY(i)) * 0.42,
      (position.getZ(i) + position.getY(i)) * 0.42,
    );
  }
  return geometry;
}

function ribbonGeometry() {
  const spots: Array<[x: number, y: number, z: number]> = [];
  for (let i = 0; i <= 14; i++) {
    const z = -5.96 + (i / 14) * 11.9;
    const x = 0.95 + Math.sin(i * 0.42) * 0.09;
    spots.push([x, paperHeight(x) + 0.014, z]);
  }
  spots.push(
    [1.03, 0.68, 6.03],
    [1.05, 0.52, 6.1],
    [1.08, 0.2, 6.14],
    [1.12, -0.02, 6.24],
    [1.18, -0.13, 6.5],
    [1.3, -0.145, 7.0],
    [1.46, -0.145, 7.55],
  );
  const positions: number[] = [];
  const index: number[] = [];
  spots.forEach(([x, y, z], i) => {
    const tail = i === spots.length - 1 ? 0.16 : 0;
    positions.push(x - 0.14, y, z + tail, x, y, z, x + 0.14, y, z + tail);
    if (i === 0) return;
    const b = i * 3;
    const a = b - 3;
    for (const k of [0, 1]) {
      index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export interface Book {
  root: Group;
  /** 0 is shut, 1 lies fully open. */
  setOpen(open: number): void;
  /** Strength of the soft shadows under the equipment. */
  setShade(amount: number): void;
}

export function createBook(maps: BookTextures): Book {
  const root = new Group();
  const right = new Group();
  const hinge = new Group();
  const left = new Group();
  hinge.position.y = BLOCK;
  left.position.y = -BLOCK;
  hinge.add(left);
  root.add(right, hinge);

  const leather = new MeshStandardMaterial({
    color: "#0f4a35",
    roughness: 0.55,
    bumpMap: maps.grain,
    bumpScale: 1.4,
  });
  const edges = new MeshStandardMaterial({ map: maps.edges, roughness: 0.95 });
  const shade = (map: Texture) =>
    new MeshBasicMaterial({
      color: "#04140d",
      alphaMap: map,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
  const shades: MeshBasicMaterial[] = [];

  for (const side of [1, -1] as const) {
    const half = side === 1 ? right : left;
    const paper = new Mesh(
      pageSurface(side),
      new MeshStandardMaterial({
        map: side === 1 ? maps.right : maps.left,
        roughness: 0.94,
      }),
    );
    const stack = new Mesh(pageStack(side), edges);
    const cover = new Mesh(
      board(PAGE_W + LIP, BOARD, PAGE_D + LIP * 2),
      leather,
    );
    cover.position.set((side * (PAGE_W + LIP)) / 2, -BOARD / 2 - 0.001, 0);
    const shadeMaterial = shade(side === 1 ? maps.rightShade : maps.leftShade);
    shades.push(shadeMaterial);
    const contact = new Mesh(pageSurface(side, 0.007), shadeMaterial);
    contact.renderOrder = 1;

    for (const mesh of [paper, stack, cover]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    half.add(paper, stack, cover, contact);
  }

  // Front cover artwork, modelled shut and then folded back with its board.
  const art = new PlaneGeometry(PAGE_W + LIP - 0.05, PAGE_D + LIP * 2 - 0.05);
  art.rotateX(-Math.PI / 2);
  art.translate((PAGE_W + LIP) / 2, BLOCK * 2 + BOARD + 0.004, 0);
  art.rotateZ(Math.PI);
  art.translate(0, BLOCK * 2, 0);
  const front = new Mesh(
    art,
    new MeshStandardMaterial({
      map: maps.cover,
      bumpMap: maps.relief,
      bumpScale: 2.2,
      roughnessMap: maps.relief,
      metalnessMap: maps.relief,
      metalness: 1,
      envMapIntensity: 1.9,
    }),
  );
  front.receiveShadow = true;
  left.add(front);

  // Leather back strip with the raised bands of a hand-bound book.
  const height = BLOCK * 2 + BOARD * 2;
  const spine = new Group();
  spine.position.y = -BOARD;
  const strip = new Mesh(board(BOARD, height, PAGE_D + LIP * 2), leather);
  strip.position.set(-BOARD / 2 + 0.02, height / 2, 0);
  strip.castShadow = true;
  spine.add(strip);
  for (const z of [-4.4, -1.5, 1.5, 4.4]) {
    const band = new Mesh(board(0.14, height * 0.94, 0.3), leather);
    band.position.set(-BOARD - 0.02, height / 2, z);
    spine.add(band);
  }
  root.add(spine);

  const ribbon = new Mesh(
    ribbonGeometry(),
    new MeshStandardMaterial({
      color: "#1fcf86",
      roughness: 0.42,
      side: DoubleSide,
    }),
  );
  ribbon.castShadow = true;
  ribbon.receiveShadow = true;
  right.add(ribbon);

  return {
    root,
    setOpen(open) {
      hinge.rotation.z = -Math.PI * (1 - open);
      spine.rotation.z = (Math.PI / 2) * open;
      spine.visible = open < 0.98;
      front.visible = open < 0.98;
      root.position.x = (-(PAGE_W + LIP) / 2) * (1 - open);
    },
    setShade(amount) {
      for (const material of shades) {
        material.opacity = amount * 0.8;
        material.visible = amount > 0.01;
      }
    },
  };
}
