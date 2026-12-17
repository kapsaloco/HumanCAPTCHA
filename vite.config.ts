import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import dts from "vite-plugin-dts";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

const LICENSE_BANNER = `/*! human-captcha v${version} | MIT License | (c) 2026 George Kapsalakos (https://kapsalakos.com) */`;

export default defineConfig({
  plugins: [
    dts({
      include: ["src"],
    }),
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
    {
      name: "redirect-root-to-demo",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === "/") {
            res.statusCode = 302;
            res.setHeader("Location", "/demo/");
            res.end();
            return;
          }
          next();
        });
      },
    },
  ],
  build: {
    lib: {
      entry: "src/index.ts",
      name: "HumanCAPTCHA",
      formats: ["es", "umd", "iife"],
      fileName: (format) => {
        if (format === "es") return "human-captcha.js";
        if (format === "iife") return "human-captcha.global.js";
        return "human-captcha.umd.cjs";
      },
    },
  },
  test: {
    environment: "jsdom",
    css: true,
    passWithNoTests: true,
  },
});
