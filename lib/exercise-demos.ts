/** Specific exercise variants only. Never infer a video for a custom lift.
 * Source titles and creators checked against YouTube oEmbed on 2026-10-04.
 * This is a source/variant check, not a clinical review. See docs/demos/youtube-sources.md.
 */
export interface ExerciseDemoSource {
  videoId: string;
  title: string;
  creator: string;
}

export const EXERCISE_DEMOS: Readonly<Record<string, ExerciseDemoSource>> = {
  "back-squat": {
    "videoId": "SW_C1A-rejs",
    "title": "How To: Deep Barbell Back Squat",
    "creator": "ScottHermanFitness"
  },
  "goblet-squat": {
    "videoId": "9KzZD_n2r64",
    "title": "How to Goblet Squat - The Complete Guide for Beginners",
    "creator": "Naomi Kong"
  },
  "deadlift": {
    "videoId": "ytGaGIn3SjE",
    "title": "How to Perform the Deadlift for Growth (5 Mistakes You’re Probably Making)",
    "creator": "Jeremy Ethier"
  },
  "romanian-deadlift": {
    "videoId": "FQKfr1YDhEk",
    "title": "How To: Dumbbell Romanian Deadlift",
    "creator": "ScottHermanFitness"
  },
  "hip-thrust": {
    "videoId": "SEdqd1n0cvg",
    "title": "How To: Hip Thrust",
    "creator": "ScottHermanFitness"
  },
  "bench-press": {
    "videoId": "rT7DgCr-3pg",
    "title": "How To: Barbell Bench Press",
    "creator": "ScottHermanFitness"
  },
  "db-bench": {
    "videoId": "VmB1G1K7v94",
    "title": "How To: Dumbbell Chest Press",
    "creator": "ScottHermanFitness"
  },
  "push-up": {
    "videoId": "IODxDxX7oi4",
    "title": "The Perfect Push Up | Do it right!",
    "creator": "Calisthenicmovement"
  },
  "barbell-row": {
    "videoId": "T3N-TO4reLQ",
    "title": "How to do Barbell Rows PROPERLY for a Big Back (AVOID MISTAKES!)",
    "creator": "ATHLEAN-X™"
  },
  "db-row": {
    "videoId": "pYcpY20QaE8",
    "title": "How To: Dumbbell Bent-Over Row (Single-Arm)",
    "creator": "ScottHermanFitness"
  },
  "lat-pulldown": {
    "videoId": "CAwf7n6Luuc",
    "title": "How To: Lat Pulldown | 3 GOLDEN RULES",
    "creator": "ScottHermanFitness"
  },
  "overhead-press": {
    "videoId": "2yjwXTZQDDI",
    "title": "How To: Standing Straight-Bar Military / Overhead Press",
    "creator": "ScottHermanFitness"
  },
  "db-shoulder-press": {
    "videoId": "qEwKCR5JCog",
    "title": "How To: Dumbbell Shoulder Press",
    "creator": "ScottHermanFitness"
  },
  "db-curl": {
    "videoId": "sAq_ocpRh_I",
    "title": "How To: Alternating Dumbbell Curl",
    "creator": "ScottHermanFitness"
  },
  "tricep-pushdown": {
    "videoId": "2-LAMcpzODU",
    "title": "How To: Tricep Pushdown (Life Fitness Cable)",
    "creator": "ScottHermanFitness"
  },
  "plank": {
    "videoId": "pSHjTRCQxIw",
    "title": "How To: Plank",
    "creator": "ScottHermanFitness"
  },
  "leg-press": {
    "videoId": "IZxyjW7MPJQ",
    "title": "How To: Seated Leg Press (Cybex)",
    "creator": "ScottHermanFitness"
  },
  "leg-extension": {
    "videoId": "YyvSfVjQeL0",
    "title": "How To: Leg Extension (Cybex)",
    "creator": "ScottHermanFitness"
  },
  "dumbbell-fly": {
    "videoId": "eozdVDA78K0",
    "title": "How To: Dumbbell Flys On A Flat Bench",
    "creator": "ScottHermanFitness"
  },
  "dumbbell-hammer-curl": {
    "videoId": "TwD-YGVP4Bk",
    "title": "How to Do a Hammer Curl | Arm Workout",
    "creator": "Howcast"
  },
  "incline-db-press": {
    "videoId": "8iPEnn-ltC8",
    "title": "How To: Dumbbell Incline Chest Press",
    "creator": "ScottHermanFitness"
  }
};

export function demoFor(exerciseId: string): ExerciseDemoSource | undefined {
  return Object.hasOwn(EXERCISE_DEMOS, exerciseId) ? EXERCISE_DEMOS[exerciseId] : undefined;
}

export function demoWatchUrl(demo: ExerciseDemoSource): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(demo.videoId)}`;
}

export function demoEmbedUrl(demo: ExerciseDemoSource): string {
  const params = new URLSearchParams({ playsinline: "1", controls: "1", rel: "0", cc_load_policy: "1" });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(demo.videoId)}?${params}`;
}
