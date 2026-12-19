import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["sql.js"],
  outputFileTracingIncludes: {
    "/api/**": [
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      "./db/migrations/**/*",
    ],
    "/portal/**": [
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      "./db/migrations/**/*",
    ],
    "/opportunities/**": [
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      "./db/migrations/**/*",
    ],
    "/portfolio/**": [
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      "./db/migrations/**/*",
    ],
  },
};

export default nextConfig;
