import type { Metadata } from "next";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./style.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://gaohanbang.github.io"),
  title: { default: "Books - Hanbang Gao", template: "%s - Hanbang Gao" },
  description: "Free interactive guides to robotics.",
  // The icon of the main website.
  icons: {
    icon: [
      { url: "/images/favicon.ico", sizes: "32x32" },
      { url: "/images/favicon.svg", type: "image/svg+xml" },
    ],
  },
  authors: [{ name: "Hanbang Gao", url: "https://gaohanbang.github.io" }],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
