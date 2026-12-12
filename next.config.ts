import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const repoBasePath = "/toptanci-b2b";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.37"],
  ...(isGitHubPages
    ? {
        output: "export",
        basePath: repoBasePath,
        trailingSlash: true,
        images: { unoptimized: true },
        env: {
          NEXT_PUBLIC_BASE_PATH: repoBasePath,
          NEXT_PUBLIC_STATIC_DEMO: "true",
        },
      }
    : {}),
};

export default nextConfig;
