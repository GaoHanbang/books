import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/Frame";
import { Rich } from "@/components/Rich";
import { books, htmlLang, labels } from "@/lib/books";

type Props = { params: Promise<{ book: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => books.map((b) => ({ book: b.slug }));

const find = async ({ params }: Props) => {
  const { book } = await params;
  return books.find((b) => b.slug === book)!;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const book = await find(props);
  return { title: `${book.title}${book.lang === "zh" ? "：" : ": "}${book.subtitle}`, description: book.description };
}

export default async function BookPage(props: Props) {
  const book = await find(props);
  const t = labels[book.lang];
  return (
    <Frame lang={htmlLang[book.lang]}>
      <div className="page-head">
        <p className="label">{book.subtitle}</p>
        <h1>{book.title}</h1>
        <p className="page-head__lead">{book.description}</p>
        <p className="links">
          <Link href="/">{t.allBooks}</Link>
          {book.twin ? <Link href={`/${book.twin.slug}/`}>{book.twin.label}</Link> : null}
        </p>
      </div>
      <nav className="contents" aria-label={t.contents}>
        <ol>
          {book.chapters.map((c) => (
            <li key={c.slug}>
              <Link href={`/${book.slug}/${c.slug}/`}>
                <span className="contents__number">{c.number}</span>
                <span>
                  <span className="contents__title">
                    <Rich>{c.title}</Rich>
                  </span>
                  <span className="contents__summary">
                    <Rich>{c.summary}</Rich>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </Frame>
  );
}
