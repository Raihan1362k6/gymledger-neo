"use client";

import { useEffect, useRef, useState } from "react";
import { links } from "@/lib/site";

/** Scene by scene, one expired member's trip through the gym. */
const scenes = [
  {
    title: "Karan’s plan ran out yesterday. The gate already knows.",
    text: "Members scan a QR code or touch the fingerprint reader. Active plans walk in. Expired ones stop at the door, and the desk can see why.",
  },
  {
    title: "He renews at the desk. Receipt GL-206 prints.",
    text: "Take UPI, cash, card or a bank transfer. His dues clear, his expiry moves forward a month, and the receipt can go straight to his WhatsApp.",
  },
  {
    title: "Back under the bar.",
    text: "His next expiry is already on the list, so the reminder goes out before he’s stopped again. PT packs count down as sessions are logged, and trainer commission lands in payroll.",
  },
  {
    title: "The front desk saw all of it.",
    text: "Every check-in, payment and reminder arrives on this one screen.",
  },
];

/** A caption shows only while the camera rests on its scene. */
const REST = 0.3;

export function Film() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let queued = 0;
    const read = () => {
      queued = 0;
      const box = root.current?.getBoundingClientRect();
      if (!box) return;
      const travelled = -box.top / Math.max(1, box.height - window.innerHeight);
      const at = Math.min(1, Math.max(0, travelled)) * scenes.length;
      const nearest = Math.round(at);
      setActive(Math.abs(at - nearest) < REST ? nearest : -1);
    };
    const onScroll = () => {
      queued ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section id="film" ref={root} className="film">
      <div className="film-view">
        <div className="scrim" data-scene={active} />
        <div className="caption caption-hero" data-on={active === 0}>
          <h1>Your whole gym, in one ledger.</h1>
          <div className="caption-side">
            <p>
              Members, fees, receipts, check-ins and staff pay in one fast app.
              WhatsApp reminders go out on time, and the assistant answers from
              your own numbers.
            </p>
            <div className="actions">
              <a className="button button-primary" href={links.signUp}>
                Start your gym
              </a>
              <a className="button button-quiet" href={links.signIn}>
                Sign in
              </a>
            </div>
          </div>
        </div>
        {scenes.map((scene, i) => (
          <div key={scene.title} className="caption" data-on={active === i + 1}>
            <h2>{scene.title}</h2>
            <p className="caption-side">{scene.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
