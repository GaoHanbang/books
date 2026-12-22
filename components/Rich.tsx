import katex from "katex";
import type { ReactNode } from "react";

/**
 * The books are written in a small markup: $maths$, `code`, **strong**, *emphasis*
 * and [label](target). `Rich` turns one such string into React nodes at build time.
 */

const maths = (tex: string, displayMode: boolean) => ({
  __html: katex.renderToString(tex, { displayMode, throwOnError: false, strict: false }),
});

export function Equation({ tex }: { tex: string }) {
  return <div className="equation" dangerouslySetInnerHTML={maths(tex, true)} />;
}

/** Index of the next `mark` at or after `from` that is not escaped with a backslash. */
function next(s: string, mark: string, from: number): number {
  for (let i = s.indexOf(mark, from); i !== -1; i = s.indexOf(mark, i + 1)) {
    if (s[i - 1] !== "\\") return i;
  }
  return -1;
}

/** Splits at `mark` positions that lie outside maths and code, so **a $x*y$ b** stays whole. */
function closing(s: string, mark: "*" | "**", from: number): number {
  let i = from;
  while (i < s.length) {
    if (s[i] === "\\" && s[i + 1] === "$") i += 2;
    else if (s[i] === "$" || s[i] === "`") {
      const end = next(s, s[i], i + 1);
      i = end === -1 ? i + 1 : end + 1;
    } else if (s.startsWith("**", i)) {
      if (mark === "**") return i;
      const end = closing(s, "**", i + 2);
      i = end === -1 ? i + 2 : end + 2;
    } else if (s[i] === "*" && mark === "*") return i;
    else i += 1;
  }
  return -1;
}

/** Reads [label](target) at `at`; the label may itself contain brackets. */
function link(s: string, at: number) {
  let depth = 0;
  for (let i = at; i < s.length; i++) {
    if (s[i] === "[") depth += 1;
    else if (s[i] === "]" && --depth === 0) {
      const m = /^\(((?:https?:\/\/|\/|#)[^\s)]*)\)/.exec(s.slice(i + 1));
      return m && i > at + 1 ? { label: s.slice(at + 1, i), href: m[1], end: i + 1 + m[0].length } : null;
    }
  }
  return null;
}

function parse(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  let text = "";
  const push = (node: ReactNode) => {
    if (text) out.push(text);
    text = "";
    out.push(node);
  };
  let i = 0;
  while (i < s.length) {
    const key = out.length + 1;
    if (s.startsWith("\\$", i)) {
      text += "$";
      i += 2;
      continue;
    }
    if (s[i] === "$" || s[i] === "`") {
      const end = next(s, s[i], i + 1);
      if (end !== -1) {
        const body = s.slice(i + 1, end);
        push(
          s[i] === "$" ? (
            <span key={key} dangerouslySetInnerHTML={maths(body.replaceAll("\\$", "$"), false)} />
          ) : (
            <code key={key}>{body}</code>
          ),
        );
        i = end + 1;
        continue;
      }
    }
    if (s[i] === "[") {
      const l = link(s, i);
      if (l) {
        const cite = l.href.startsWith("#ref-");
        push(
          <a
            key={key}
            href={l.href}
            className={cite ? "cite" : undefined}
            {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}
          >
            {cite && /^\d+$/.test(l.label) ? `[${l.label}]` : parse(l.label)}
          </a>,
        );
        i = l.end;
        continue;
      }
    }
    if (s[i] === "*") {
      const mark = s[i + 1] === "*" ? "**" : "*";
      const end = closing(s, mark, i + mark.length);
      if (end > i + mark.length) {
        const body = parse(s.slice(i + mark.length, end));
        push(mark === "**" ? <strong key={key}>{body}</strong> : <em key={key}>{body}</em>);
        i = end + mark.length;
        continue;
      }
      text += mark;
      i += mark.length;
      continue;
    }
    text += s[i];
    i += 1;
  }
  if (text) out.push(text);
  return out;
}

export function Rich({ children }: { children: string }) {
  return <>{parse(children)}</>;
}

/** The same string without markup, for page titles and descriptions. */
export const plain = (s: string) =>
  s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`$]/g, "").replace(/\s+/g, " ").trim();
