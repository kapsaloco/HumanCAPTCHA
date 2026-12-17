import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

const LICENSE_BANNER = `/*! human-captcha v${version} | MIT License | (c) 2026 George Kapsalakos (https://kapsalakos.com) */`;

export default defineConfig({
  plugins: [
    {
      name: "license-banner",
      enforce: "post",
      generateBundle(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type === "chunk" && !output.code.startsWith(LICENSE_BANNER)) {
            output.code = `${LICENSE_BANNER}\n${output.code}`;
          }
        }
      },
    },
  ],
  build: {
    emptyOutDir: false,
    lib: {
      entry: "src/server/index.ts",
      formats: ["es", "cjs"],
      fileName: (format) => (format === "es" ? "server.js" : "server.cjs"),
    },
  },
});
