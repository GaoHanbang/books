import type { NextConfig } from "next";

// Static site, served at https://gaohanbang.github.io/books/
const nextConfig: NextConfig = {
  output: "export",
  basePath: "/books",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
