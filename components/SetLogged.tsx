/**
 * The beat between tapping "Log set" and the rest timer, on an escalation
 * ladder so a routine set and a personal best don't feel the same.
 *
 * Routine set: a green disc pops in, the check draws itself on, and one ring
 * pulses outward and is gone. Contained, over in half a second.
 *
 * A best is the same beat one step up: a larger disc in cyan, the colour this
 * system uses for arrival, with its own ripple, and the number in the
 * foreground. It used to flood the whole screen green, which made it a second
 * full-field takeover in a session that can end on the orange PR, and the
 * floods are the scarce thing. Only real numbers to beat get here, never a
 * first-ever log of a lift.
 *
 * Which left the first-ever log with nothing. It is not a best — there was
 * nothing to beat, and saying otherwise is the kind of empty congratulation
 * this product does not do — but it is not a routine set either: it is the
 * only set of that lift that will ever be the first one, and it is the set
 * every later session reads its numbers back from. So it gets the middle rung,
 * cyan for arrival at a smaller disc, and says what it has just set up.
 *
 * Presentational only — LogSession owns the timing and what comes next — which
 * is also what lets the /frames gallery show the exact thing the app shows.
 */
export default function SetLogged({
  summary,
  best,
  first = false,
  lift,
  resting,
  onSkip,
}: {
  /** What was logged, phrased for a glance: "145 lb × 6" or "12 reps". */
  summary: string;
  /** A personal best — only ever true when there was a prior number to beat. */
  best: boolean;
  /** The first set she has ever logged of this lift. Never true beside `best`. */
  first?: boolean;
  /** The lift's name, for the beat that is about the lift rather than the set. */
  lift?: string;
  /** Whether a rest timer follows, or this was the last set of the session. */
  resting: boolean;
  onSkip?: () => void;
}) {
  const footer = resting ? "Resting next · tap to skip" : "That's the session · tap to finish";

  if (first && !best) {
    return (
      <main
        onClick={onSkip}
        role="status"
        aria-live="polite"
        className="mx-auto flex w-full max-w-[430px] flex-1 cursor-pointer flex-col items-center justify-center px-6 text-center"
      >
        <div className="relative grid h-24 w-24 place-items-center">
          <span aria-hidden className="ring-pulse absolute inset-0 rounded-full bg-cyan" />
          <span className="stamp relative grid h-24 w-24 place-items-center rounded-full bg-cyan text-ground">
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="h-12 w-12"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path className="check-draw" d="M5 13l4 4L19 7" />
            </svg>
          </span>
        </div>
        <p className="rise statement mt-6 text-figure text-cyan">New lift</p>
        {lift && <p className="rise mt-1 text-title text-fg">{lift}</p>}
        <p className="rise tabular mt-1 text-emphasis text-dim">{summary}</p>
        {/*
          The useful half of the moment: this set is the number the lift comes
          back at, so the next time she picks it the app already knows what she
          does. Said once, here, where it has just become true.
        */}
        <p className="rise mt-3 text-body leading-snug text-dim">
          Next time it comes back at this.
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip?.();
          }}
          className="mt-10 text-caption text-dim"
        >
          {footer}
        </button>
      </main>
    );
  }

  if (best) {
    return (
      <main
        onClick={onSkip}
        role="status"
        aria-live="polite"
        className="mx-auto flex w-full max-w-[430px] flex-1 cursor-pointer flex-col items-center justify-center px-6 text-center"
      >
        <div className="relative grid h-28 w-28 place-items-center">
          <span aria-hidden className="ring-pulse absolute inset-0 rounded-full bg-cyan" />
          <span className="stamp relative grid h-28 w-28 place-items-center rounded-full bg-cyan text-ground">
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="h-14 w-14"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path className="check-draw" d="M5 13l4 4L19 7" />
            </svg>
          </span>
        </div>
        <p className="rise statement mt-6 text-display text-cyan">New best</p>
        <p className="rise tabular mt-1 text-title text-fg">{summary}</p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip?.();
          }}
          className="mt-10 text-caption text-dim"
        >
          {footer}
        </button>
      </main>
    );
  }

  return (
    <main
      onClick={onSkip}
      role="status"
      aria-live="polite"
      className="mx-auto flex w-full max-w-[430px] flex-1 cursor-pointer flex-col items-center justify-center px-6 text-center"
    >
      <div className="relative grid h-20 w-20 place-items-center">
        {/* One ripple out from the disc, then gone. */}
        <span aria-hidden className="ring-pulse absolute inset-0 rounded-full bg-done" />
        <span className="stamp relative grid h-20 w-20 place-items-center rounded-full bg-done text-ground">
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="h-10 w-10"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path className="check-draw" d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </div>
      <p className="rise statement mt-5 text-title text-fg">Logged</p>
      <p className="rise tabular mt-1 text-emphasis text-dim">{summary}</p>
      {/*
        See Arrival: the surface handler is for thumbs, this is the same action
        reachable by keyboard and switch. `role="status"` announces; it does not
        operate.
      */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSkip?.();
        }}
        className="mt-10 text-caption text-dim"
      >
        {footer}
      </button>
    </main>
  );
}
