import type { ReactNode } from "react";
import Link from "next/link";
import { Wordmark } from "./Wordmark";

// The books live inside the main website, so these links leave the /books folder.
const site = [
  ["Publications", "/publications/"],
  ["Teaching", "/teaching/"],
  ["Capabilities", "/portfolio/"],
  ["CV", "/cv/"],
] as const;

export function Frame({ children, lang }: { children: ReactNode; lang?: string }) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="masthead">
        <a className="masthead__name" href="/" aria-label="Hanbang Gao">
          <Wordmark />
        </a>
        <nav aria-label="Main">
          <ul>
            {site.map(([title, url]) => (
              <li key={url}>
                <a href={url}>{title}</a>
              </li>
            ))}
            <li>
              <Link href="/" aria-current="page">
                Books
              </Link>
            </li>
          </ul>
        </nav>
      </header>
      <main id="main" lang={lang}>
        {children}
      </main>
      <footer className="footer">
        <p className="footer__name">Hanbang Gao</p>
        <p>Built with Next.js in Nantes and Paris, 2026.</p>
        <p>AI tools were used for programming, writing and proofreading.</p>
      </footer>
    </>
  );
}
