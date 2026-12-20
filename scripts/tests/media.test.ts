import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { generateHeroImage } from "../media/generate-hero.js";

describe("copyright-safe hero image pipeline", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        try {
          rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
        } catch {
          // Ignore transient Windows file handle release delay in temp cleanup.
        }
      }
    }
  });

  it("generates a valid 1200x630 WebP under 120 KB locally in mock mode", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "ai-blog-media-"));
    tempDirs.push(outDir);

    const hero = await generateHeroImage({
      slug: "open-webui-self-hosting-guide",
      title: "How to Self-Host Open WebUI With Docker and Ollama",
      postType: "guide",
      siteName: "OpenStackLab",
      pubDate: new Date("2026-12-20T06:00:00Z"),
      mock: true,
      outputRoot: outDir,
    });

    expect(hero.generator).toBe("satori-card");
    expect(hero.width).toBe(1200);
    expect(hero.height).toBe(630);
    expect(hero.bytes).toBeGreaterThan(1000);
    expect(hero.bytes).toBeLessThan(120 * 1024);

    const meta = await sharp(readFileSync(hero.filePath)).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });
});
