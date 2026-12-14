import { resolve } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  // A self-contained server for the Docker image; the root is where the workspace starts.
  output: "standalone",
  outputFileTracingRoot: resolve(process.cwd(), "../.."),
  transpilePackages: ["@lior/schema"],
};

export default config;
