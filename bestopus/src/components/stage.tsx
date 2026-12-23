"use client";

import { useEffect, useRef, useState } from "react";
import type { BarbellScene } from "./barbell-scene";
import { loadedKg, LOGIN_URL, PLATES, REGISTER_URL } from "@/lib/site";

export function Stage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [loaded, setLoaded] = useState(0);
  const [inLoading, setInLoading] = useState(false);

  useEffect(() => {
    const stage = stageRef.current!;
    const hero = heroRef.current!;
    const view = viewRef.current!;
    const canvas = canvasRef.current!;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let scene: BarbellScene | undefined;
    let cancelled = false;
    let visible = true;
    let unit = hero.offsetHeight || 1;
    let top = stage.offsetTop;

    const onScroll = () => {
      const p = (window.scrollY - top) / unit;
      scene?.setProgress(Math.min(Math.max(p, 0), PLATES.length + 1));
      setInLoading(p > 0.45 && p < PLATES.length + 0.55);
    };
    const updateActive = () => scene?.setActive(visible && !document.hidden);

    const resize = new ResizeObserver(() => {
      unit = hero.offsetHeight || 1;
      top = stage.offsetTop;
      scene?.resize();
      onScroll();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateActive();
    });

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      scene?.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        (event.clientY / window.innerHeight) * 2 - 1,
      );
    };

    // Drag sideways on the hero to spin the plate.
    let dragX: number | null = null;
    const onDown = (event: PointerEvent) => {
      if ((event.target as Element).closest("a, button, h1, p")) return;
      dragX = event.clientX;
    };
    const onDrag = (event: PointerEvent) => {
      if (dragX === null) return;
      scene?.spin((event.clientX - dragX) * 0.045);
      dragX = event.clientX;
    };
    const onUp = () => {
      dragX = null;
    };

    const onLost = (event: Event) => {
      event.preventDefault();
      scene?.setActive(false);
      setStatus("failed");
    };

    resize.observe(hero);
    resize.observe(view);
    visibility.observe(stage);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", updateActive);
    hero.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onDrag, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    canvas.addEventListener("webglcontextlost", onLost);

    import("./barbell-scene")
      .then(({ createBarbellScene }) =>
        cancelled
          ? undefined
          : createBarbellScene(canvas, {
              reducedMotion,
              onLoaded: setLoaded,
              onReady: () => setStatus("ready"),
            }),
      )
      .then((created) => {
        if (!created) return;
        if (cancelled) {
          created.dispose();
          return;
        }
        scene = created;
        onScroll();
        updateActive();
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });

    return () => {
      cancelled = true;
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", updateActive);
      hero.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene?.dispose();
    };
  }, []);

  return (
    <div ref={stageRef} className="stage">
      <div ref={viewRef} className="stage-view" data-status={status} aria-hidden="true">
        <canvas ref={canvasRef} />
        <div className="stage-scrim" />
        <div className="scale" data-on={inLoading}>
          <span className="scale-label">On the bar</span>
          <span className="scale-value">
            <span key={loaded} className="scale-number">
              {loadedKg(loaded)}
            </span>{" "}
            kg
          </span>
        </div>
      </div>

      <div className="stage-copy">
        <section ref={heroRef} className="hero">
          <div className="wrap">
            <h1>
              Run the gym.
              <br />
              Not the <em>spreadsheet.</em>
            </h1>
            <p className="lede">
              Members, fees, receipts, PT, payroll and attendance in one fast app, with WhatsApp
              reminders built in.
            </p>
            <div className="actions">
              <a className="btn btn-primary" href={REGISTER_URL}>
                Create your gym
              </a>
              <a className="btn btn-quiet" href={LOGIN_URL}>
                Sign in
              </a>
            </div>
          </div>
        </section>

        <div id="features">
          {PLATES.map((plate) => (
            <section key={plate.name} className="step">
              <div className="wrap">
                <div className="step-text">
                  <p className="step-name">
                    {plate.name} <span>{plate.kg} kg</span>
                  </p>
                  <h2>{plate.title}</h2>
                  <p>{plate.body}</p>
                </div>
              </div>
            </section>
          ))}
        </div>

        <section className="lift">
          <div className="wrap">
            <h2>{loadedKg(PLATES.length)} kg of admin, off your back.</h2>
          </div>
        </section>
      </div>
    </div>
  );
}
