"use client";

import Image from "next/image";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { links } from "@/lib/site";

const screens = [
  {
    id: "dashboard",
    label: "Dashboard",
    alt: "Dashboard with this month’s collections, active members, dues to collect, a revenue chart and a list of members who need attention",
  },
  {
    id: "members",
    label: "Members",
    alt: "Member directory sorted by expiry date, with expired members and their dues at the top",
  },
  {
    id: "payments",
    label: "Payments",
    alt: "Payments list with numbered receipts beside a ring chart of how people pay",
  },
  {
    id: "attendance",
    label: "Check-ins",
    alt: "Check-ins screen with the door QR code and a live list of who is training",
  },
  {
    id: "messages",
    label: "WhatsApp",
    alt: "WhatsApp templates for expiry reminders, receipts, dues and birthdays, with a phone preview",
  },
  {
    id: "assistant",
    label: "AI assistant",
    alt: "Assistant chat with suggested questions, such as who expires this week",
  },
] as const;

export function Preview() {
  const [active, setActive] = useState(0);
  const [live, setLive] = useState(false);
  const tilt = useRef<HTMLDivElement>(null);

  const show = (index: number) => {
    setActive(index);
    setLive(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (active + step + screens.length) % screens.length;
    show(next);
    document.getElementById(`tab-${screens[next].id}`)?.focus();
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || live) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    tilt.current?.style.setProperty("--turn", `${x * 5}deg`);
    tilt.current?.style.setProperty("--tip", `${y * -3.5}deg`);
  };

  const level = () => {
    tilt.current?.style.removeProperty("--turn");
    tilt.current?.style.removeProperty("--tip");
  };

  return (
    <section id="preview" className="preview">
      <div className="split">
        <h2>Have a proper look around.</h2>
        <p>
          These are real screens from the demo gym, Iron Forge Fitness. Flick
          through them, or run the app right here and click whatever you like.
        </p>
      </div>

      <div className="preview-bar">
        <div
          className="tabs"
          role="tablist"
          aria-label="App screens"
          onKeyDown={onKeyDown}
        >
          {screens.map((screen, i) => (
            <button
              key={screen.id}
              id={`tab-${screen.id}`}
              type="button"
              role="tab"
              aria-selected={!live && i === active}
              aria-controls="screens"
              tabIndex={i === active ? 0 : -1}
              onClick={() => show(i)}
            >
              {screen.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="button button-quiet button-small"
          onClick={() => {
            level();
            setLive(!live);
          }}
        >
          {live ? "Back to screenshots" : "Run the app here"}
        </button>
      </div>

      <div
        id="screens"
        className="deck"
        role="tabpanel"
        aria-labelledby={`tab-${screens[active].id}`}
        data-live={live}
        onPointerMove={onPointerMove}
        onPointerLeave={level}
      >
        <div className="deck-rise">
          <div ref={tilt} className="deck-tilt">
            {screens.map((screen, i) => {
              const place = (i - active + screens.length) % screens.length;
              return (
                <div
                  key={screen.id}
                  className="screen"
                  data-place={
                    place === screens.length - 1 ? "gone" : Math.min(place, 4)
                  }
                  aria-hidden={live || place !== 0}
                >
                  <Image
                    src={`/app/${screen.id}.webp`}
                    alt={screen.alt}
                    width={1920}
                    height={1200}
                    sizes="(max-width: 1320px) 92vw, 1200px"
                  />
                </div>
              );
            })}
            {live && (
              <iframe
                className="screen screen-live"
                src={links.live}
                title="GymLedger Neo sign-in page"
              />
            )}
          </div>
        </div>
      </div>

      <p className="preview-note">
        Sign in or create a workspace to use the app. It keeps its data in your
        browser, so nothing you do there affects anyone else.{" "}
        <a href={links.live} target="_blank" rel="noreferrer">
          Open it in a new tab
        </a>
      </p>
    </section>
  );
}
