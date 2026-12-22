import Link from "next/link";
import { Frame } from "@/components/Frame";
import { Cover } from "@/components/Cover";
import { books, htmlLang } from "@/lib/books";

export default function Home() {
  return (
    <Frame>
      <div className="page-head">
        <h1>Books</h1>
        <p className="page-head__lead">
          Interactive guides to robotics, free to read. Every figure can be played with: move a slider and see what changes.
        </p>
      </div>
      <ul className="shelf">
        {books.map((book) => (
          <li key={book.slug} lang={htmlLang[book.lang]}>
            <Link href={`/${book.slug}/`}>
              <Cover slug={book.slug} />
              <h2>{book.title}</h2>
              <p className="shelf__subtitle">{book.subtitle}</p>
            </Link>
            <p>{book.description}</p>
            <p className="label">
              {book.lang === "zh" ? `${book.chapters.length} 章 · 中文` : `${book.chapters.length} chapters · English`}
            </p>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

