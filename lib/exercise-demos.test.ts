import { describe, expect, it } from "vitest";
import { EXERCISES } from "./exercises";
import { demoEmbedUrl, demoFor, demoWatchUrl, EXERCISE_DEMOS } from "./exercise-demos";

describe("curated exercise demos", () => {
  it("maps only known exercise IDs to specific videos with creator credit", () => {
    const known = new Set(EXERCISES.map((e) => e.id));
    for (const [id, demo] of Object.entries(EXERCISE_DEMOS)) {
      expect(known.has(id), id).toBe(true);
      expect(demo.videoId, id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(demo.creator.trim().length, id).toBeGreaterThan(0);
      expect(demo.title.trim().length, id).toBeGreaterThan(0);
    }
  });

  it("does not assign guessed videos to custom, unknown or prototype names", () => {
    for (const id of ["custom-back-squat", "unknown", "__proto__", "constructor"]) {
      expect(demoFor(id)).toBeUndefined();
    }
  });

  it("keeps the dumbbell Romanian deadlift distinct from the barbell deadlift", () => {
    expect(demoFor("romanian-deadlift")?.title).toContain("Dumbbell Romanian Deadlift");
    expect(demoFor("romanian-deadlift")?.videoId).not.toBe(demoFor("deadlift")?.videoId);
  });

  it("uses the same specific video for embed and fallback, with controls and no autoplay", () => {
    for (const demo of Object.values(EXERCISE_DEMOS)) {
      const embed = new URL(demoEmbedUrl(demo));
      const watch = new URL(demoWatchUrl(demo));
      expect(embed.origin).toBe("https://www.youtube-nocookie.com");
      expect(embed.pathname).toBe(`/embed/${watch.searchParams.get("v")}`);
      expect(embed.searchParams.get("controls")).toBe("1");
      expect(embed.searchParams.get("autoplay")).not.toBe("1");
    }
  });
});
