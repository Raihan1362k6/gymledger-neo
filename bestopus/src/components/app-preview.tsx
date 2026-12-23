"use client";

import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { APP_URL } from "@/lib/site";

const SCREENS = [
  { id: "dashboard", label: "Dashboard", alt: "Dashboard with monthly collections, active members, dues and a revenue chart" },
  { id: "members", label: "Members", alt: "Member directory sorted by expiry date, with plan, dues and status" },
  { id: "payments", label: "Payments", alt: "Payments list with receipt numbers and a breakdown by payment method" },
  { id: "attendance", label: "Check-ins", alt: "Door check-in screen with a QR code and today’s live attendance" },
  { id: "pt", label: "PT packs", alt: "Personal training packs with sessions remaining for each member" },
  { id: "staff", label: "Payroll", alt: "Staff cards with salary, commission and today’s clock-in" },
  { id: "messages", label: "WhatsApp", alt: "WhatsApp message templates with a phone preview" },
  { id: "assistant", label: "AI assistant", alt: "AI assistant chat with a summary of the data it can read" },
];

export function AppPreview() {
  const [current, setCurrent] = useState(0);
  const [live, setLive] = useState(false);
  const tiltRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const select = (index: number) => {
    setCurrent(index);
    setLive(false);
  };

  const onKey = (event: KeyboardEvent) => {
    const last = SCREENS.length - 1;
    const next =
      event.key === "ArrowRight" ? (current === last ? 0 : current + 1)
      : event.key === "ArrowLeft" ? (current === 0 ? last : current - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : -1;
    if (next < 0) return;
    event.preventDefault();
    select(next);
    tabsRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };

  const tilt = (x: number, y: number) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = tiltRef.current;
      if (el) el.style.transform = `rotateX(${-y * 5}deg) rotateY(${x * 7}deg)`;
    });
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (live || event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    tilt(
      (event.clientX - box.left) / box.width - 0.5,
      (event.clientY - box.top) / box.height - 0.5,
    );
  };

  return (
    <section id="preview" className="preview">
      <div className="wrap">
        <div className="preview-head">
          <h2>Look around before you sign in.</h2>
          <p>
            These are real screens from the demo gym, Iron Forge Fitness. Run the live app here and
            click through it yourself.
          </p>
        </div>

        <div ref={tabsRef} className="tabs" role="tablist" aria-label="App screens" onKeyDown={onKey}>
          {SCREENS.map((screen, i) => (
            <button
              key={screen.id}
              id={`tab-${screen.id}`}
              type="button"
              role="tab"
              aria-selected={i === current}
              aria-controls="preview-panel"
              tabIndex={i === current ? 0 : -1}
              onClick={() => select(i)}
            >
              {screen.label}
            </button>
          ))}
        </div>

        <div className="device-space" onPointerMove={onMove} onPointerLeave={() => tilt(0, 0)}>
          <div className="device-rise">
            <div ref={tiltRef} className="device">
              <div
                id="preview-panel"
                className="device-screen"
                role="tabpanel"
                aria-labelledby={`tab-${SCREENS[current].id}`}
              >
                {SCREENS.map((screen, i) => (
                  <picture key={screen.id} data-on={i === current}>
                    <source media="(max-width: 700px)" srcSet={`/app/${screen.id}-m.webp`} />
                    {/* Pre-sized WebP captures, so the image optimizer has nothing to add. */}
                    <img
                      src={`/app/${screen.id}.webp`}
                      alt={i === current ? screen.alt : ""}
                      width={1600}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                    />
                  </picture>
                ))}
                {live && (
                  <iframe
                    src={`${APP_URL}/${SCREENS[current].id}`}
                    title="GymLedger Neo live demo"
                    allow="clipboard-write"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="preview-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              tilt(0, 0);
              setLive(!live);
            }}
          >
            {live ? "Back to screenshots" : "Run the live app here"}
          </button>
          <a className="btn btn-quiet" href={APP_URL} target="_blank" rel="noreferrer">
            Open in a new tab
          </a>
        </div>
      </div>
    </section>
  );
}
