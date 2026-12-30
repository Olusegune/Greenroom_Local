import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("splash screen", () => {
  it("is shown when the app opens, not again after a language change reloads the window", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain('useState<"show" | "fade" | "gone">(() => (splashSeen() ? "gone" : "show"))');
    expect(app).toContain("sessionStorage.setItem(SPLASH_SEEN");
  });
});
