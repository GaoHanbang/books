import type { Book, Lang } from "./types";
import { chapters as reinforcementLearning } from "@/content/rl";
import { chapters as foundationModels } from "@/content/fm";
import { chapters as strainsEn } from "@/content/strains-en";
import { chapters as strainsZh } from "@/content/strains-zh";

export const books: Book[] = [
  {
    slug: "reinforcement-learning-for-robots",
    lang: "en",
    title: "Reinforcement Learning for Robots",
    subtitle: "An Interactive Guide",
    description:
      "How robots learn by trial and error: from the first policy gradients to simulation, walking machines, skilled hands and safe deployment on real hardware.",
    chapters: reinforcementLearning,
  },
  {
    slug: "foundation-models-for-robots",
    lang: "en",
    title: "Foundation Models for Robots",
    subtitle: "An Interactive Guide",
    description:
      "How large models see, plan and act: vision-language-action policies, action tokens, diffusion and flow matching, world models, and what it takes to run them on a robot.",
    chapters: foundationModels,
  },
  {
    slug: "thinking-in-strains",
    lang: "en",
    title: "Thinking in Strains",
    subtitle: "An Interactive Guide to Continuum Robots",
    description:
      "How to model robots that bend: from a rigid chain with more and more links to Cosserat rods, strain coordinates, dynamics, tendons and contact.",
    chapters: strainsEn,
    twin: { slug: "thinking-in-strains-zh", label: "中文版" },
  },
  {
    slug: "thinking-in-strains-zh",
    lang: "zh",
    title: "以应变思考",
    subtitle: "连续体机器人互动指南",
    description:
      "怎样为会弯曲的机器人建模：从连杆越来越多的刚体链出发，走到 Cosserat 杆、应变坐标、动力学、肌腱驱动与接触。",
    chapters: strainsZh,
    twin: { slug: "thinking-in-strains", label: "English" },
  },
];

export const labels = {
  en: {
    chapter: (n: string) => `Chapter ${n}`,
    contents: "Contents",
    inThisChapter: "In this chapter",
    allBooks: "All books",
    updated: "Updated",
    papers: (n: number) => `Key papers (${n})`,
    math: "Going deeper",
    reading: "Further reading",
    quiz: "Check your understanding",
    answer: "Answer",
    references: "References",
    later: "When to come back to this chapter",
    previous: "Previous chapter",
    next: "Next chapter",
    notation: "Notation in the paper",
    derived: "Derived here",
    intuition: "Intuition, not an equation from the papers",
    unverified: "Our reading of the paper; not confirmed by its authors",
    colon: ": ",
  },
  zh: {
    chapter: (n: string) => `第 ${n} 章`,
    contents: "目录",
    inThisChapter: "本章内容",
    allBooks: "全部书目",
    updated: "更新于",
    papers: (n: number) => `关键论文（${n} 篇）`,
    math: "深入推导",
    reading: "延伸阅读",
    quiz: "想一想",
    answer: "答案",
    references: "参考文献",
    later: "什么时候再回来看这一章",
    previous: "上一章",
    next: "下一章",
    notation: "论文中的记号",
    derived: "本书推导",
    intuition: "物理直觉，不是论文中的公式",
    unverified: "本书对论文的理解，未经原作者确认",
    colon: "：",
  },
} satisfies Record<Lang, unknown>;

export const htmlLang = { en: "en", zh: "zh-Hans" } satisfies Record<Lang, string>;
