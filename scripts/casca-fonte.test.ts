import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

describe("casca: fonte Geist só no Beta", () => {
  test(".casca-beta usa Geist Variable", () => {
    const m = css.match(/\.casca-beta[^{]*\{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('"Geist Variable"');
    expect(css).toMatch(/\.casca-beta \.num\s*\{[^}]*tabular-nums/);
  });
  test("body/:root global não usa Geist (versão anterior intacta)", () => {
    const body = css.match(/\n\s*body\s*\{([^}]*)\}/);
    expect(body![1]).toContain('"Inter"');
    expect(body![1]).not.toContain("Geist");
    const root = css.match(/\n:root\s*\{([^}]*)\}/);
    expect(root![1]).not.toContain("Geist");
  });
});
