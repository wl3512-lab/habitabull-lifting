import { afterEach, describe, expect, it, vi } from "vitest";
import { resumePosition, replaceSessionSets, unfinishedSessions, startedAgo, finishSession, secondsRemaining, endTimedWork, nextUnfinished, doneSetsOf } from "./session-memory";
import { historyFor } from "./engine";
import type { Session } from "./types";

const session = (): Session => ({ date: "2026-09-28", label: "Push", startedAt: "2026-09-28T18:00:00Z", exercises: [
  { exerciseId: "bench-press", sets: [{ weight: 115, reps: 6, done: true }, { weight: 115, reps: 6, done: false }] },
  { exerciseId: "plank", sets: [{ weight: 0, reps: 45, done: false }] },
] });

describe("session recovery", () => {
  it("recovers the chosen exercise and timer after serialization", () => {
    const s = { ...session(), checkpoint: { exerciseIndex: 1, timer: { seconds: 120, endsAt: 200000, exerciseId: "plank", weight: 0, reps: 45 } } };
    expect(resumePosition(JSON.parse(JSON.stringify(s)))).toEqual(s.checkpoint);
  });
  it("falls back to the next unlogged exercise for older saves", () => {
    const s = session(); s.exercises[0].sets.forEach(x => x.done = true);
    expect(resumePosition(s)).toEqual({ exerciseIndex: 1, timer: null });
  });
  it("ignores a stale checkpoint after the exercise list changed", () => {
    const s = { ...session(), checkpoint: { exerciseIndex: 99, timer: { seconds: 60, endsAt: 200000, exerciseId: "gone", weight: 0, reps: 1 } } };
    expect(resumePosition(s)).toEqual({ exerciseIndex: 0, timer: null });
  });
  it("offers older unfinished workouts without mixing them into today", () => {
    const old = session();
    const current = { ...session(), date: "2026-09-29" };
    const finished = { ...session(), date: "2026-09-27", completedAt: "2026-09-27T19:00:00Z" };
    expect(unfinishedSessions([current, finished, old], "2026-09-29", Date.parse("2026-09-29T09:00:00Z")).map(s => s.date)).toEqual(["2026-09-28"]);
  });
  it("keeps an unfinished workout on offer for 24 hours after she started it", () => {
    expect(unfinishedSessions([session()], "2026-09-29", Date.parse("2026-09-29T17:59:00Z"))).toHaveLength(1);
  });
  it("lets the offer go after 24 hours, and the sets she logged still count", () => {
    const s = session();
    expect(unfinishedSessions([s], "2026-09-29", Date.parse("2026-09-29T18:00:00Z"))).toEqual([]);
    expect(historyFor([s], "bench-press")).toEqual([[{ weight: 115, reps: 6, done: true }]]);
  });
  it("says how long ago an unfinished workout started, in hours", () => {
    expect(startedAgo(session(), Date.parse("2026-09-29T05:30:00Z"))).toBe("11 hours ago");
    expect(startedAgo(session(), Date.parse("2026-09-28T19:00:00Z"))).toBe("1 hour ago");
  });
  it("counts minutes under an hour, never zero", () => {
    expect(startedAgo(session(), Date.parse("2026-09-28T18:40:00Z"))).toBe("40 minutes ago");
    expect(startedAgo(session(), Date.parse("2026-09-28T18:00:30Z"))).toBe("1 minute ago");
  });
  it("calls an old save with no start time yesterday's", () => {
    const { startedAt: _, ...s } = session();
    expect(startedAgo(s)).toBe("yesterday");
  });
  it("counts an older save with no start time from the end of its own day", () => {
    const { startedAt: _, ...s } = session();
    expect(unfinishedSessions([s], "2026-09-29", new Date(2026, 8, 29, 23, 0).getTime())).toHaveLength(1);
    expect(unfinishedSessions([s], "2026-09-30", new Date(2026, 8, 30, 0, 30).getTime())).toEqual([]);
  });
  it("adding an unfinished set reopens a completed day without losing logged sets", () => {
    const s = session(); s.exercises.forEach(e => e.sets.forEach(x => x.done = true));
    s.completedAt = "2026-09-28T19:00:00Z";
    const out = replaceSessionSets(s, 0, [...s.exercises[0].sets, { weight: 120, reps: 5, done: false }]);
    expect(out.completedAt).toBeUndefined();
    expect(out.exercises[0].sets.slice(0, 2)).toEqual(s.exercises[0].sets);
  });
  it("finishing retains the original date and only completed sets, clearing recovery state", () => {
    const s = { ...session(), checkpoint: { exerciseIndex: 1, timer: null } };
    const out = finishSession(s, "2026-09-29T12:00:00Z");
    expect(out.date).toBe("2026-09-28");
    expect(out.completedAt).toBe("2026-09-29T12:00:00Z");
    expect(out.exercises).toEqual([{ exerciseId: "bench-press", sets: [{ weight: 115, reps: 6, done: true }] }]);
    expect(out.checkpoint).toBeUndefined();
  });
  it("uses the original timer deadline rather than restarting after a reload", () => {
    expect(secondsRemaining(200000, 155000)).toBe(45);
    expect(secondsRemaining(200000, 210000)).toBe(0);
  });
});


it("ending a cardio timer logs elapsed minutes before finishing", () => {
  const s: Session = { date: "2026-09-29", label: "Cardio", exercises: [{ exerciseId: "treadmill", sets: [{ weight: 4, reps: 20, done: false }] }] };
  const timer = { seconds: 1200, endsAt: 1200000, exerciseId: "treadmill", weight: 4, reps: 20, mode: "work" as const };
  const out = finishSession(endTimedWork(s, 0, timer, 260000), "2026-09-29T12:00:00Z");
  expect(out.exercises[0].sets).toEqual([{ weight: 4, reps: 4, done: true }]);
});

it("does not count an empty workout as completed", () => {
  const s = session(); s.exercises.forEach(e => e.sets.forEach(set => set.done = false));
  expect(finishSession(s, "2026-09-29T12:00:00Z").completedAt).toBeUndefined();
});


it("keeps session checkpoints, notes and weight-input preference through save/load and backup restore", async () => {
  const { EMPTY, save, load } = await import("./storage");
  const { buildBackup, parseBackup } = await import("./backup");
  const memory = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { setItem: (k: string, v: string) => memory.set(k, v), getItem: (k: string) => memory.get(k) ?? null } });
  const s = { ...session(), note: "Keep this", checkpoint: { exerciseIndex: 1, timer: { seconds: 120, endsAt: 200000, exerciseId: "plank", weight: 0, reps: 45 } } };
  const state = { ...EMPTY, profile: { name: "QA", level: "new" as const, equipment: [], trainingDays: [1], createdAt: "2026-09-28T12:00:00Z", weightInput: "plates" as const }, sessions: [s] };
  expect(save(state)).toBe(true);
  const reopened = load();
  // Loading gives a session from before ids one from its date, and changes nothing else.
  const withId = { ...s, id: `s-${s.date}` };
  expect(reopened.sessions).toEqual([withId]);
  // The original is kept once, untouched, beside the migrated state.
  expect(memory.get("habitabull.v1.before-session-ids")).toBe(JSON.stringify(state));
  const restored = parseBackup(JSON.parse(JSON.stringify(buildBackup(reopened))))!.state;
  expect(restored.sessions).toEqual([withId]);
  expect(restored.profile?.weightInput).toBe("plates");
  expect(resumePosition(restored.sessions[0]).timer?.endsAt).toBe(200000);
});

it("keeps the load-the-bar answer through a backup restore", async () => {
  const { EMPTY } = await import("./storage");
  const { buildBackup, parseBackup } = await import("./backup");
  const state = {
    ...EMPTY,
    profile: { name: "QA", level: "new" as const, equipment: [], trainingDays: [1], createdAt: "2026-09-28T12:00:00Z", loadTheBar: false },
  };
  const restored = parseBackup(JSON.parse(JSON.stringify(buildBackup(state))))!.state;
  expect(restored.profile?.loadTheBar).toBe(false);
});

afterEach(() => vi.unstubAllGlobals());

describe("where to go when a lift is finished", () => {
  /*
    The bug this is here for: a lift added at the rack is appended, so the
    screen read "last in the list" as "last of the session". Finishing it
    offered Finish workout as the orange button with two untouched lifts above
    it, and one tap ended the session.
  */
  const half = (): Session => ({
    date: "2026-10-20",
    label: "Leg day w abs",
    exercises: [
      { exerciseId: "hip-thrust", sets: [{ weight: 135, reps: 8, done: true }] },
      { exerciseId: "leg-press", sets: [{ weight: 180, reps: 8, done: false }] },
      { exerciseId: "ab-crunch", sets: [{ weight: 40, reps: 10, done: false }] },
    ],
  });

  it("sends her back to the lift she has not done, from the end of the list", () => {
    const added = half();
    added.exercises[1].sets[0].done = true;
    added.exercises[2].sets[0].done = true;
    added.exercises.push({ exerciseId: "cable-curl", sets: [{ weight: 25, reps: 10, done: false }] });
    // Standing on the added lift with it unfinished: it is its own answer.
    expect(nextUnfinished(added, 3)).toBe(3);
  });

  it("wraps, because the work left is usually behind her", () => {
    const s = half();
    s.exercises.push({ exerciseId: "cable-curl", sets: [{ weight: 25, reps: 10, done: true }] });
    expect(nextUnfinished(s, 3)).toBe(1);
  });

  it("is null only when there is nothing left anywhere", () => {
    const s = half();
    for (const e of s.exercises) for (const set of e.sets) set.done = true;
    expect(nextUnfinished(s, 0)).toBeNull();
    expect(nextUnfinished(s, 2)).toBeNull();
  });

  it("skips the lift she is standing on when that one is done", () => {
    const s = half();
    s.exercises[1].sets[0].done = true;
    expect(nextUnfinished(s, 1)).toBe(2);
  });
});

describe("what she has already done today", () => {
  it("is every logged set of that lift, and nothing planned", () => {
    const s: Session = {
      date: "2026-10-20",
      label: "Push",
      exercises: [
        {
          exerciseId: "bench-press",
          sets: [
            { weight: 135, reps: 5, done: true },
            { weight: 145, reps: 5, done: true },
            { weight: 155, reps: 5, done: false },
          ],
        },
        { exerciseId: "db-row", sets: [{ weight: 45, reps: 10, done: true }] },
      ],
    };
    expect(doneSetsOf(s, "bench-press").map((x) => x.weight)).toEqual([135, 145]);
    expect(doneSetsOf(s, "squat")).toEqual([]);
  });
});
