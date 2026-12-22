import type { Aside, Citation, Lang, Section, Source } from "@/lib/types";
import { labels } from "@/lib/books";
import { figures } from "@/figures";
import { Equation, Rich } from "./Rich";

function SourceNote({ source, lang }: { source: Source; lang: Lang }) {
  const t = labels[lang];
  const note = source.kind === "paper" ? source.originalNotation : source.note;
  const from =
    source.kind === "paper"
      ? [source.paper, source.section, source.eq, source.page].filter(Boolean).join(", ")
      : t[source.kind];
  return (
    <div className="source" data-kind={source.kind}>
      <p>
        {from}
        {source.unverified ? <em> · {t.unverified}</em> : null}
      </p>
      {note ? (
        <p>
          {source.kind === "paper" ? t.notation + t.colon : null}
          <Rich>{note}</Rich>
        </p>
      ) : null}
    </div>
  );
}

function Equations({ of, lang }: { of: Section | Aside; lang: Lang }) {
  return of.equations?.map((tex, i) => {
    const source = of.equationProvenances?.[i] ?? of.provenance;
    return (
      <div key={i}>
        <Equation tex={tex} />
        {source ? <SourceNote source={source} lang={lang} /> : null}
      </div>
    );
  });
}

const Paragraphs = ({ items }: { items?: string[] }) =>
  items?.map((text, i) => (
    <p key={i}>
      <Rich>{text}</Rich>
    </p>
  ));

const List = ({ items }: { items?: string[] }) =>
  items?.length ? (
    <ul>
      {items.map((text, i) => (
        <li key={i}>
          <Rich>{text}</Rich>
        </li>
      ))}
    </ul>
  ) : null;

const Code = ({ code }: { code?: { content: string } }) =>
  code ? (
    <pre tabIndex={0}>
      <code>{code.content}</code>
    </pre>
  ) : null;

type PaperEntry = Omit<Citation, "id"> & { id?: number };

function Paper({ paper, anchor }: { paper: PaperEntry; anchor?: boolean }) {
  const title = <Rich>{paper.title}</Rich>;
  return (
    <li id={anchor ? `ref-${paper.id}` : undefined} value={anchor ? paper.id : undefined}>
      {paper.authors} ({paper.year}).{" "}
      {paper.url ? (
        <a href={paper.url} target="_blank" rel="noopener">
          {title}
        </a>
      ) : (
        title
      )}
      . <em>{paper.venue}</em>.
      {paper.note ? (
        <span className="paper__note">
          <Rich>{paper.note}</Rich>
        </span>
      ) : null}
    </li>
  );
}

export function Papers({ papers, anchor }: { papers: PaperEntry[]; anchor?: boolean }) {
  const items = papers.map((paper, i) => <Paper key={i} paper={paper} anchor={anchor} />);
  return anchor ? <ol className="papers">{items}</ol> : <ul className="papers">{items}</ul>;
}

function AsideBox({ aside, lang }: { aside: Aside; lang: Lang }) {
  const t = labels[lang];
  return (
    <details className="aside">
      <summary>
        <span className="label">{aside.kind === "math" ? t.math : t.reading}</span>
        <span className="aside__title">
          <Rich>{aside.title}</Rich>
        </span>
        {aside.subtitle ? (
          <span className="aside__subtitle">
            <Rich>{aside.subtitle}</Rich>
          </span>
        ) : null}
      </summary>
      <Paragraphs items={aside.paragraphs} />
      <Equations of={aside} lang={lang} />
      <List items={aside.list} />
      <Code code={aside.code} />
      {aside.papers?.length ? <Papers papers={aside.papers.map((p) => ({ ...p, note: p.takeaway }))} /> : null}
    </details>
  );
}

export function SectionBody({ section, lang }: { section: Section; lang: Lang }) {
  const t = labels[lang];
  const Figure = section.diagram && figures[section.diagram.id];
  if (section.diagram && !Figure) throw new Error(`Unknown figure ${section.diagram.id}`);
  const [head, ...rows] = section.table?.rows ?? [];
  return (
    <>
      {section.italic ? (
        <div className="italic">
          <Paragraphs items={section.paragraphs} />
        </div>
      ) : (
        <Paragraphs items={section.paragraphs} />
      )}
      <Equations of={section} lang={lang} />
      <List items={section.list} />
      {section.definitions?.length ? (
        <dl>
          {section.definitions.map((d) => (
            <div key={d.term}>
              <dt>
                <Rich>{d.term}</Rich>
              </dt>
              <dd>
                <Rich>{d.definition}</Rich>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {section.quiz ? (
        <div className="quiz">
          <p className="label">{t.quiz}</p>
          <p>
            <Rich>{section.quiz.question}</Rich>
          </p>
          <details>
            <summary className="label">{t.answer}</summary>
            <p>
              <Rich>{section.quiz.answer}</Rich>
            </p>
          </details>
        </div>
      ) : null}
      {Figure ? (
        <figure id={section.diagram!.id}>
          <Figure />
          {section.diagram!.caption ? (
            <figcaption>
              <Rich>{section.diagram!.caption}</Rich>
            </figcaption>
          ) : null}
        </figure>
      ) : null}
      <Code code={section.code} />
      {head ? (
        <div className="table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {head.map((cell, i) => (
                  <th key={i} scope="col">
                    <Rich>{cell}</Rich>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (
                    <td key={i}>
                      <Rich>{cell}</Rich>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {section.expandables?.map((aside, i) => <AsideBox key={i} aside={aside} lang={lang} />)}
    </>
  );
}
