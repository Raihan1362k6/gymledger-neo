import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, smooth } from "./math";

export type Finish = "paint" | "matte" | "steel" | "glow" | "glass";
export type Vec = [number, number, number];
export type Materials = Record<Finish, Material>;

interface Placed {
  at?: Vec;
  rot?: Vec;
  color?: string;
  finish?: Finish;
}

export function createMaterials(): Materials {
  return {
    paint: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.3,
    }),
    matte: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      side: DoubleSide,
    }),
    steel: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.26,
      metalness: 1,
    }),
    glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glass: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.08,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  };
}

/**
 * Collects simple parts and merges them per material, so a whole squat rack
 * costs the GPU two or three draw calls instead of sixty.
 */
export class Kit {
  private readonly parts = new Map<Finish, BufferGeometry[]>();

  /** Grounded parts darken towards the floor, a cheap stand-in for occlusion. */
  constructor(private readonly grounded = true) {}

  add(source: BufferGeometry, options: Placed = {}) {
    const {
      at = [0, 0, 0],
      rot = [0, 0, 0],
      color = "#10181a",
      finish = "paint",
    } = options;
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.deleteAttribute("uv");
    geometry.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...rot)),
        new Vector3(1, 1, 1),
      ),
    );

    const position = geometry.getAttribute("position");
    const colors = new Float32Array(position.count * 3);
    const tint = new Color(color);
    const shaded = this.grounded && finish !== "glow" && finish !== "glass";
    for (let i = 0; i < position.count; i++) {
      const light = shaded
        ? 0.5 + 0.5 * smooth(clamp(position.getY(i) / 0.55))
        : 1;
      colors[i * 3] = tint.r * light;
      colors[i * 3 + 1] = tint.g * light;
      colors[i * 3 + 2] = tint.b * light;
    }
    geometry.setAttribute("color", new BufferAttribute(colors, 3));

    const bucket = this.parts.get(finish);
    if (bucket) bucket.push(geometry);
    else this.parts.set(finish, [geometry]);
    return this;
  }

  box(w: number, h: number, d: number, options?: Placed, radius = 0.014) {
    const r = Math.min(radius, Math.min(w, h, d) / 2 - 0.0005);
    return this.add(
      r > 0.002
        ? new RoundedBoxGeometry(w, h, d, 1, r)
        : new BoxGeometry(w, h, d),
      options,
    );
  }

  /** A cylinder lying along the given axis. */
  rod(
    radius: number,
    length: number,
    axis: "x" | "y" | "z",
    options: Placed = {},
    sides = 14,
    farRadius = radius,
  ) {
    const geometry = new CylinderGeometry(farRadius, radius, length, sides);
    if (axis === "x") geometry.rotateZ(-Math.PI / 2);
    if (axis === "z") geometry.rotateX(Math.PI / 2);
    return this.add(geometry, options);
  }

  build(materials: Materials) {
    const group = new Group();
    for (const [finish, parts] of this.parts) {
      const mesh = new Mesh(mergeGeometries(parts), materials[finish]);
      const solid = finish !== "glow" && finish !== "glass";
      mesh.castShadow = solid;
      mesh.receiveShadow = solid;
      group.add(mesh);
      parts.forEach((part) => part.dispose());
    }
    this.parts.clear();
    return group;
  }
}
