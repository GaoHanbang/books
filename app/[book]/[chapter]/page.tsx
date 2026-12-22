import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/Frame";
import { Papers, SectionBody } from "@/components/Parts";
import { Rich, plain } from "@/components/Rich";
import { books, htmlLang, labels } from "@/lib/books";

type Props = { params: Promise<{ book: string; chapter: string }> };

export const dynamicParams = false;
export const generateStaticParams = () =>
  books.flatMap((b) => b.chapters.map((c) => ({ book: b.slug, chapter: c.slug })));

const find = async ({ params }: Props) => {
  const { book: bookSlug, chapter } = await params;
  const book = books.find((b) => b.slug === bookSlug)!;
  return { book, index: book.chapters.findIndex((c) => c.slug === chapter) };
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { book, index } = await find(props);
  const chapter = book.chapters[index];
  return { title: `${plain(chapter.title)} - ${book.title}`, description: plain(chapter.summary) };
}

export default async function ChapterPage(props: Props) {
  const { book, index } = await find(props);
  const t = labels[book.lang];
  const chapter = book.chapters[index];
  const around = [
    [t.previous, book.chapters[index - 1]],
    [t.next, book.chapters[index + 1]],
  ] as const;

  return (
    <Frame lang={htmlLang[book.lang]}>
      <header className="page-head page-head--chapter">
        <p className="label">
          <Link href={`/${book.slug}/`}>{book.title}</Link> · {t.chapter(chapter.number)}
        </p>
        <h1>
          <Rich>{chapter.title}</Rich>
        </h1>
        <p className="page-head__lead">
          <Rich>{chapter.summary}</Rich>
        </p>
        {chapter.updated ? (
          <p className="page-head__date">
            {t.updated} {chapter.updated}
          </p>
        ) : null}
      </header>
      <div className="reading">
        <nav className="toc" aria-label={t.inThisChapter}>
          <p className="label">{t.inThisChapter}</p>
          <ol>
            {chapter.sections.map((s, i) =>
              s.heading ? (
                <li key={i}>
                  <a href={`#s${i}`}>
                    <Rich>{s.heading}</Rich>
                  </a>
                </li>
              ) : null,
            )}
          </ol>
        </nav>
        <article className="prose">
          {chapter.introLiterature ? (
            <details className="aside">
              <summary>
                <span className="aside__title">{t.papers(chapter.introLiterature.papers.length)}</span>
              </summary>
              {chapter.introLiterature.summary ? (
                <p>
                  <Rich>{chapter.introLiterature.summary}</Rich>
                </p>
              ) : null}
              <Papers papers={chapter.introLiterature.papers} />
            </details>
          ) : null}
          {chapter.sections.map((s, i) => (
            <section key={i} id={`s${i}`}>
              {s.heading ? (
                <h2>
                  <Rich>{s.heading}</Rich>
                </h2>
              ) : null}
              <SectionBody section={s} lang={book.lang} />
            </section>
          ))}
          {chapter.futureRef ? (
            <section>
              <h2>{t.later}</h2>
              <p>
                <Rich>{chapter.futureRef}</Rich>
              </p>
            </section>
          ) : null}
          {chapter.references?.length ? (
            <section id="references">
              <h2>{t.references}</h2>
              <Papers papers={chapter.references} anchor />
            </section>
          ) : null}
        </article>
      </div>
      <nav className="around">
        {around.map(([label, c]) =>
          c ? (
            <Link key={label} href={`/${book.slug}/${c.slug}/`}>
              <span className="label">{label}</span>
              <span className="around__title">
                <Rich>{c.title}</Rich>
              </span>
            </Link>
          ) : null,
        )}
      </nav>
    </Frame>
  );
}
