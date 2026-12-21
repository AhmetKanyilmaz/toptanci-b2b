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
    : {
        async headers() {
          return [
            {
              source: "/uploads/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; sandbox" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
