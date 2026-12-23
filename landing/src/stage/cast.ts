import { Color, Vector3 } from "three";
import { Crowd, type Place, Puppet, Route } from "./crowd";
import { FLOOR, type Gym, STATUS } from "./gym";
import { clamp, lerp, ramp, smooth } from "./math";
import { GYM_SCALE, paperHeight } from "./sizes";

type Spot = { x: number; z: number; turn: number };

/** A point in a piece of equipment's own metres, on the page. */
function beside(spot: Spot, x: number, y: number, z: number) {
  const cos = Math.cos(spot.turn);
  const sin = Math.sin(spot.turn);
  return {
    x: spot.x + GYM_SCALE * (x * cos + z * sin),
    y: paperHeight(spot.x) + GYM_SCALE * y,
    z: spot.z + GYM_SCALE * (-x * sin + z * cos),
  };
}

/* The expired member's day: gate, front desk, then back through the gate. */
const gateX = FLOOR.gate.x - 0.475 * GYM_SCALE;
const deskFront = { x: 5.62, z: -2.72 };
const toDesk = new Route([
  [gateX, -3.02],
  [gateX - 0.3, -3.12],
  [deskFront.x + 0.2, -2.98],
  [deskFront.x, deskFront.z],
]);
const toFloor = new Route([
  [deskFront.x, deskFront.z],
  [deskFront.x + 0.2, -3.05],
  [gateX - 0.25, -3.2],
  [gateX, -2.8],
  [gateX, 0.3],
  [gateX - 0.6, 1.0],
]);

/* A member whose plan is running low still walks straight in to a treadmill. */
const passX = FLOOR.gate.x + 0.475 * GYM_SCALE;
const deck = beside(FLOOR.treadmillB, 0, 0.205, -0.1);
const toTreadmill = new Route([
  [passX, -4.6],
  [passX, 0.0],
  [passX - 0.5, 0.9],
  [5.75, 3.7],
  [5.2, deck.z],
  [deck.x, deck.z],
]);

/* And someone cools down with a walk around the free weights. */
const coolDown = new Route([
  [-4.2, -0.75],
  [-1.7, -0.95],
  [-1.15, -0.2],
  [-1.2, 3.6],
  [-1.7, 4.4],
  [-3.3, 4.4],
  [-3.75, 3.7],
  [-4.05, 1.0],
  [-4.2, -0.75],
]);

/** How far the treadmills have folded away before the monitor shot. */
export const clearing = (film: number) => smooth(ramp(film, 3.3, 3.7));

const heading = (route: Route, t: number) => {
  const a = route.at(t - 0.02);
  const b = route.at(t + 0.02);
  return Math.atan2(b.x - a.x, b.z - a.z);
};

export class Cast {
  readonly crowd = new Crowd(200);
  private readonly puppet = new Puppet(this.crowd);
  private readonly bar = new Vector3();
  private readonly karan = new Color();
  private readonly iron = new Color("#101617");
  private readonly laneRed = new Color("#ff4d5e");
  private readonly laneGreen = new Color("#3dffa2");
  private readonly still = new Puppet(this.crowd);
  private readonly pace = { karan: 0, arrival: 0 };
  private readonly last = { karan: 0, arrival: 0 };
  private treadmill = 0;

  constructor(private readonly gym: Gym) {}

  /** 1 while someone covers ground, easing to 0 when the scroll stops. */
  private tempo(who: "karan" | "arrival", distance: number, dt: number) {
    const speed = Math.abs(distance - this.last[who]) / Math.max(dt, 1e-3);
    this.last[who] = distance;
    this.pace[who] += (clamp(speed / 0.6) - this.pace[who]) * clamp(dt * 9);
    return this.pace[who];
  }

  private place(
    x: number,
    z: number,
    turn: number,
    color: Color,
    size: number,
    y = paperHeight(x),
  ): Place {
    return { x, y, z, turn, color, size: size * GYM_SCALE };
  }

  /**
   * @param time  seconds, for everything that loops
   * @param film  position in the story, 0 (wide shot) to 4 (front desk screen)
   * @param pop   how far each person has risen from the page, by entrance order
   * @param dt    seconds since the last frame, 0 when everything holds still
   */
  update(
    time: number,
    film: number,
    pop: (order: number) => number,
    dt: number,
  ) {
    const { puppet, crowd, gym } = this;
    const staying = 1 - clearing(film);
    crowd.begin();

    // Under the bar.
    const cycle = (time * 0.36) % 1;
    const depth =
      cycle < 0.42
        ? smooth(ramp(cycle, 0.06, 0.42))
        : 1 - smooth(ramp(cycle, 0.46, 0.8));
    const rack = beside(FLOOR.rack, 0, 0.055, 0);
    puppet.squatting(depth, this.bar);
    puppet.draw(
      this.place(rack.x, rack.z, FLOOR.rack.turn, STATUS.active, pop(6), rack.y),
    );
    gym.barbell.position.set(this.bar.x, this.bar.y + 0.055, this.bar.z);

    // Running.
    const belt = beside(FLOOR.treadmillA, 0, 0.205, -0.12);
    puppet.striding(time * 1.32, 1);
    puppet.draw(
      this.place(belt.x, belt.z, FLOOR.treadmillA.turn, STATUS.active, pop(3) * staying, belt.y),
    );

    // A PT session on the mat: client curls, trainer counts.
    const clientSpot = beside(FLOOR.mat, -0.42, 0.036, 0.12);
    const client = this.place(
      clientSpot.x,
      clientSpot.z,
      0.5,
      STATUS.active,
      pop(7),
      clientSpot.y,
    );
    const curl = 0.5 - 0.5 * Math.cos(time * 1.9);
    puppet.standing(time);
    puppet.swing(0, 0.04, 0.2 + 2.1 * curl);
    puppet.swing(1, 0.04, 0.2 + 2.1 * (1 - curl));
    puppet.draw(client);
    puppet.dumbbell(client, 0, this.iron);
    puppet.dumbbell(client, 1, this.iron);

    const trainerSpot = beside(FLOOR.mat, 0.42, 0.036, 0.42);
    puppet.standing(time + 2);
    puppet.reach(0, 0.1, 1.12, 0.25);
    puppet.reach(1, -0.1, 1.1 + Math.sin(time * 3.8) * 0.012, 0.27);
    puppet.draw(
      this.place(trainerSpot.x, trainerSpot.z, -1.25, STATUS.staff, pop(8), trainerSpot.y),
    );

    // Cool-down walk.
    const lap = (time * 0.92) / coolDown.length;
    const t = lap - Math.floor(lap);
    const walker = coolDown.at(t);
    puppet.striding((time * 0.92) / (0.98 * GYM_SCALE), 0);
    puppet.draw(this.place(walker.x, walker.z, heading(coolDown, t), STATUS.active, pop(9)));

    // Front desk.
    const paying = ramp(film, 1.62, 1.74) * (1 - ramp(film, 2.3, 2.45));
    puppet.standing(time + 1);
    puppet.reach(0, 0.2, 1.02, 0.36);
    puppet.reach(1, -0.12, 1.06 + Math.sin(time * 2.2) * 0.01 * paying, 0.42);
    puppet.draw(this.place(2.18, -0.52, 2.72, STATUS.staff, pop(1)));

    this.expiredMember(time, film, paying, pop(2), dt);
    this.arrivingMember(time, film, pop(5) * staying, dt);
    crowd.end();
  }

  private expiredMember(
    time: number,
    film: number,
    paying: number,
    pop: number,
    dt: number,
  ) {
    const { puppet, gym } = this;
    const renewed = smooth(ramp(film, 1.87, 1.97));
    this.karan.copy(STATUS.expired).lerp(STATUS.active, renewed);

    const out = smooth(ramp(film, 1.16, 1.62));
    const back = smooth(ramp(film, 2.34, 2.92));
    const route = back > 0 ? toFloor : toDesk;
    const along = back > 0 ? back : out;
    const { x, z, distance } = route.at(along);
    const walking = along > 0.004 && along < 0.996;
    const pace = this.tempo("karan", distance, dt);

    let turn = 0;
    if (walking) turn = heading(route, along);
    // Settle to face the counter at the end of the walk.
    if (back === 0 && out > 0.86) turn = lerp(turn, 0, ramp(out, 0.86, 0.99));

    this.still.standing(time + 4);
    puppet.striding(distance / (0.98 * GYM_SCALE), 0);
    puppet.settle(this.still, walking ? 1 - pace : 1);
    const scanning = smooth(ramp(film, 0.55, 0.9)) * (1 - ramp(film, 1.12, 1.22));
    const hand = Math.max(scanning, paying);
    if (hand > 0.001) {
      const target = paying > scanning ? [0.02, 1.12, 0.4] : [-0.4, 1.13, 0.3];
      const rest = puppet.hand[1];
      puppet.reach(
        1,
        lerp(rest.x, target[0], hand),
        lerp(rest.y, target[1], hand),
        lerp(rest.z, target[2], hand),
      );
    }
    puppet.draw(this.place(x, z, turn, this.karan, pop));

    // The gate knows before anyone at the desk has to say it.
    const blocked = 0.62 + 0.38 * Math.sin(time * 5.2) * smooth(ramp(film, 0.5, 0.9));
    gym.lanes[0].color
      .copy(this.laneRed)
      .multiplyScalar(blocked)
      .lerp(this.laneGreen, renewed);
    const letIn = smooth(ramp(film, 2.45, 2.62));
    this.setWings(0, letIn);
  }

  private arrivingMember(time: number, film: number, pop: number, dt: number) {
    const { puppet, gym } = this;
    const along =
      0.27 * smooth(ramp(film, 0.3, 0.98)) + 0.73 * smooth(ramp(film, 1.06, 1.95));
    const { x, z, distance } = toTreadmill.at(along);
    const pace = this.tempo("arrival", distance, dt);

    // Once on the belt the legs keep going on their own.
    const aboard = smooth(ramp(along, 0.93, 1));
    this.treadmill += dt * 0.95 * aboard;
    this.still.standing(time + 6);
    puppet.striding(distance / (0.98 * GYM_SCALE) + this.treadmill, 0.1);
    puppet.settle(this.still, 1 - Math.max(pace, aboard));

    const step = smooth(ramp(along, 0.85, 0.91));
    const y = lerp(paperHeight(x), deck.y, step);
    const turn = along < 0.002 ? 0 : heading(toTreadmill, Math.min(along, 0.97));
    puppet.draw(this.place(x, z, turn, STATUS.expiring, pop, y));

    gym.lanes[1].color.copy(this.laneGreen);
    const near = clamp(1.4 - Math.abs(z - FLOOR.gate.z - 0.1) / 1.9);
    this.setWings(1, smooth(near));
  }

  private setWings(lane: 0 | 1, open: number) {
    for (const wing of this.gym.wings) {
      if (wing.lane === lane) wing.hinge.rotation.y = wing.swing * open;
    }
  }
}
