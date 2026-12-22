import type { Metadata } from "next";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./style.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://gaohanbang.github.io"),
  title: { default: "Books - Hanbang Gao", template: "%s - Hanbang Gao" },
  description: "Free interactive guides to robotics.",
  icons: { icon: "/images/favicon.ico" }, // the icon of the main website
  authors: [{ name: "Hanbang Gao", url: "https://gaohanbang.github.io" }],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
