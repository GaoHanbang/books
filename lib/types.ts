export type Lang = "en" | "zh";

export type Citation = {
  id: number;
  authors: string;
  year: string;
  title: string;
  venue: string;
  url?: string;
  note?: string;
};
export type ChapterCitation = Citation;

/** Where an equation comes from: a paper, our own derivation, or an intuition. */
export type Source = { unverified?: boolean } & (
  | { kind: "paper"; paper: string; section?: string; eq?: string; page?: string; originalNotation?: string }
  | { kind: "derived"; note?: string }
  | { kind: "intuition"; note?: string }
);

type Maths = {
  equations?: string[];
  provenance?: Source;
  equationProvenances?: (Source | undefined)[];
};

export type Aside = Maths & {
  kind?: "reading" | "math";
  title: string;
  subtitle?: string;
  paragraphs?: string[];
  list?: string[];
  code?: { language?: string; content: string };
  papers?: (Omit<Citation, "id" | "note"> & { takeaway: string })[];
};

export type Section = Maths & {
  heading?: string;
  paragraphs?: string[];
  definitions?: { term: string; definition: string }[];
  list?: string[];
  quiz?: { question: string; answer: string };
  expandables?: Aside[];
  diagram?: { id: string; caption?: string };
  code?: { language?: string; content: string };
  table?: { rows: string[][] };
  italic?: boolean;
};

export type Chapter = {
  slug: string;
  number: string;
  title: string;
  summary: string;
  sections: Section[];
  published?: string;
  updated?: string;
  futureRef?: string;
  introLiterature?: { summary?: string; papers: Citation[] };
  references?: Citation[];
};

export type Book = {
  slug: string;
  lang: Lang;
  title: string;
  subtitle: string;
  description: string;
  chapters: Chapter[];
  /** Same book in the other language. */
  twin?: { slug: string; label: string };
};
