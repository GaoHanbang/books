"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { email, pages } from "@/lib/site";
import { Wordmark } from "./Wordmark";

/** The same header as on the main website, with the same menu on small screens. */
export function Masthead() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.classList.add("menu-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("menu-open");
    };
  }, [open]);

  return (
    <header className="masthead">
      <button className="masthead__toggle" type="button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <a className="masthead__name" href="/" aria-label="Hanbang Gao">
        <Wordmark />
      </a>
      <a className="masthead__contact" href={`mailto:${email}`}>
        Contact
      </a>
      <nav id="site-nav" className="masthead__nav" aria-label="Main">
        <ul>
          {pages.map(([title, url]) => (
            <li key={url}>
              <a href={url}>{title}</a>
            </li>
          ))}
          <li>
            <Link href="/" aria-current="page" onClick={close}>
              Books
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
