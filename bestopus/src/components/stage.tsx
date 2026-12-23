"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The 3D ledger, fixed behind the page. It loads after the text is readable,
 * and falls back to a still picture where WebGL is not available.
 */
export function Stage() {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "live" | "still">("loading");

  useEffect(() => {
    const film = document.getElementById("film");
    const closing = document.getElementById("start");
    if (!host.current || !film || !closing) return;

    let cancelled = false;
    let stop: (() => void) | undefined;
    const target = host.current;

    import("@/stage/stage")
      .then(({ createStage }) =>
        createStage(target, {
          film,
          closing,
          screenshot: "/app/dashboard.webp",
          calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        }),
      )
      .then((dispose) => {
        if (cancelled) return dispose();
        stop = dispose;
        setState("live");
      })
      .catch((error) => {
        console.warn("Showing a still picture instead of the 3D scene", error);
        if (!cancelled) setState("still");
      });

    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div
      ref={host}
      className="stage"
      data-state={state}
      aria-hidden="true"
    />
  );
}
