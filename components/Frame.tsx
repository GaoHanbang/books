import type { ReactNode } from "react";
import Link from "next/link";
import { email, pages, profiles } from "@/lib/site";
import { Masthead } from "./Masthead";

/** Header and footer, the same as on the main website. */
export function Frame({ children, lang }: { children: ReactNode; lang?: string }) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Masthead />
      <main id="main" lang={lang}>
        {children}
      </main>
      <footer className="footer">
        <div className="footer__grid">
          <div>
            <p className="footer__name">Hanbang Gao</p>
            <p>
              Postdoctoral Researcher in Robotics
              <br />
              Mines Paris – PSL
              <br />
              Paris, France
            </p>
            <p>
              <a href={`mailto:${email}`}>{email}</a>
            </p>
            <a className="footer__logo" href="https://www.minesparis.psl.eu/">
              {/* The picture belongs to the main website. */}
              <img src="/images/mines-paris-psl-white.png" alt="Mines Paris – PSL" width={200} height={94} loading="lazy" />
            </a>
          </div>
          <div>
            <h2 className="label">Profiles</h2>
            <ul>
              {profiles.map(([title, url]) => (
                <li key={url}>
                  <a href={url}>{title}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="label">Pages</h2>
            <ul>
              {pages.map(([title, url]) => (
                <li key={url}>
                  <a href={url}>{title}</a>
                </li>
              ))}
              <li>
                <Link href="/">Books</Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="footer__legal">
          © Hanbang Gao. Built with Next.js in Nantes and Paris, 2026. AI tools were used for programming, writing and proofreading.
        </p>
      </footer>
    </>
  );
}
