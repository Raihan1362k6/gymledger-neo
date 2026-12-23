"use client";

import { useEffect, useState } from "react";
import { links } from "@/lib/site";

export function Header() {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    // Watches the top edge of the window: clear over the 3D, solid elsewhere.
    const over = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) over.add(entry.target);
          else over.delete(entry.target);
        }
        setSolid(over.size === 0);
      },
      { rootMargin: "0px 0px -98% 0px" },
    );
    for (const id of ["film", "start"]) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <header className="header" data-solid={solid}>
      <a className="brand" href="#film" aria-label="GymLedger Neo, back to top">
        <span className="brand-mark">GL</span>
        <span className="brand-name">GymLedger</span>
      </a>
      <nav aria-label="Main">
        <a className="header-link header-anchor" href="#preview">
          Preview
        </a>
        <a className="header-link header-anchor" href="#ledger">
          Try a payment
        </a>
        <a className="header-link" href={links.signIn}>
          Sign in
        </a>
        <a className="button button-primary button-small" href={links.signUp}>
          Start<span className="header-wide">&nbsp;your gym</span>
        </a>
      </nav>
    </header>
  );
}
