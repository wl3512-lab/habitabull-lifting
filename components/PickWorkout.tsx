"use client";

import { useEffect, useRef, useState } from "react";
import { adjustedLine, readConstraints } from "@/lib/adjust";
import type { Constraints } from "@/lib/constraints";
import { byId, nameOf } from "@/lib/exercises";
import { Pill } from "./ui";
import { generateRoutine, sessionTarget } from "@/lib/engine";
import { count } from "@/lib/plural";
import { libraryChoices, sameLineup, weekChoices } from "@/lib/workouts";
import { TEMPLATES } from "@/lib/templates";
import type { PlannedExercise, Profile, Routine, SavedWorkout, Session } from "@/lib/types";
import type { TemplateId } from "@/lib/templates";

const SHORT = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** What starting one of these produces: a named lineup, and nothing else. */
export interface WorkoutChoice {
  label: string;
  exercises: PlannedExercise[];
  template?: TemplateId;
  /**
   * The saved workout it came from, when it came from one. Running it is still
   * a one-off for the week; this is what lets the screen at the end offer to
   * put a lift she added into the workout she was doing, which is the one
   * thing that was impossible before: the session knew it was "adapted" and
   * nothing knew what it had been adapted from.
   */
  workoutId?: string;
}

/**
 * One lift on the preview, which can be slid off it.
 *
 * Removing a lift here is about today and nothing else — the saved workout is
 * not edited, the week is not edited — so the gesture is the whole control and
 * there is no confirm behind it. Put back is one tap on Undo underneath.
 *
 * The drag only ever goes left and only commits past 72px, which is far enough
 * that it cannot be the tail of a scroll. A vertical move of more than 10px
 * hands the gesture back to the page: this list is inside a scrolling screen
 * and a row that eats the scroll is worse than a row that cannot be removed.
 * `touch-action: pan-y` tells the browser the same thing up front.
 *
 * Everything the gesture does, the ✕ does. A gesture is not a control until
 * there is a button that does the same job, and a swipe is unreachable from a
 * keyboard and invisible to a screen reader.
 */
function LiftRow({
  name,
  shape,
  onRemove,
}: {
  name: string;
  shape: string;
  onRemove: () => void;
}) {
  const [dx, setDx] = useState(0);
  const from = useRef<{ x: number; y: number } | null>(null);
  const dragging = useRef(false);

  return (
    <li className="relative overflow-hidden border-t border-line first:border-t-0">
      {/* What is under the row, revealed as it moves. Never red: nothing in
          this product is, and a lift being taken off today is not a failure. */}
      <span
        aria-hidden
        className="absolute inset-y-0 right-0 flex items-center pr-[18px] text-body text-dim"
      >
        Remove
      </span>
      <div
        className="relative flex min-h-14 touch-pan-y items-center justify-between gap-3 bg-card px-[18px] py-3"
        style={{ transform: `translateX(${dx}px)`, transition: dragging.current ? "none" : "transform 160ms ease-out" }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          from.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!from.current) return;
          const moveX = e.clientX - from.current.x;
          const moveY = e.clientY - from.current.y;
          if (!dragging.current) {
            if (Math.abs(moveY) > 10) {
              from.current = null;
              return;
            }
            if (moveX > -10) return;
            dragging.current = true;
            // Capture keeps the row following a thumb that wanders off it. Not
            // every pointer can be captured (a synthetic one cannot), and a
            // throw here would take the gesture down with it.
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // The drag still works; it just stops if the thumb leaves.
            }
          }
          setDx(Math.max(-120, Math.min(0, moveX)));
        }}
        onPointerUp={() => {
          const gone = dx < -72;
          from.current = null;
          dragging.current = false;
          if (gone) onRemove();
          else setDx(0);
        }}
        onPointerCancel={() => {
          from.current = null;
          dragging.current = false;
          setDx(0);
        }}
      >
        <span className="head min-w-0 truncate text-emphasis text-fg">{name}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="tabular text-body text-dim">{shape}</span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name} from today`}
            className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-emphasis text-dim transition-colors hover:bg-raise hover:text-fg"
          >
            ✕
          </button>
        </span>
      </div>
    </li>
  );
}

/**
 * The list of workouts to start today: on a day the plan says rest, and on a
 * planned day, where the plan is the first card and the rest is a switch.
 *
 * On a rest day:
 *
 * "Train anyway" used to pull up whichever day came next in the rotation and
 * open it, which answers a question nobody asked. Somebody training on a rest
 * day has already decided to train and usually knows what: the gap in the week
 * is chest, or the legs session got missed on Tuesday. The app picking for her
 * meant backing out of a squat day she did not want and going to the editor.
 *
 * So this asks. The list is hers rather than the library's: the workouts she
 * saved by name first, then the days of her own week, which are the versions
 * she shaped rather than the templates they were generated from. Picking "Leg
 * day" here gets the leg day she built.
 *
 * Under her own workouts are the app's, generated for her level and her kit at
 * the moment they are shown, so "give me a leg day" is one tap for somebody who
 * does not want to think about it. And under those, logging as she goes, for
 * the day where the answer is none of the above.
 *
 * One tap starts any of them. There is no confirm step, because every row here
 * is already a statement of what it will do and a second screen between a
 * person standing in a gym and their first set is the thing this product keeps
 * removing.
 */
export default function PickWorkout({
  profile,
  workouts = [],
  routines,
  dayLibrary,
  sessions = [],
  today,
  planned,
  onStartPlanned,
  onAdjust,
  onPick,
  onQuick,
  onBack,
}: {
  /** Her level and her kit, which is what the app's own workouts are built to. */
  profile: Profile;
  workouts?: SavedWorkout[];
  /** Her week. Each day is her edited version of it, which is the point. */
  routines: Routine[];
  /**
   * Her version of each day type, which is what answers "I used to do legs":
   * a leg day that has since left her week still exists here, shaped the way
   * she shaped it.
   */
  dayLibrary?: Record<string, PlannedExercise[]>;
  /**
   * Her logged history, which is where the numbers on the preview come from.
   * A saved workout stores the shape it was saved with; what she will actually
   * be handed is last time's weight and reps, so showing the stored numbers is
   * showing her something that is about to be replaced. "0 × 8" under a lift
   * she has done for months was the version of that nobody could read past.
   */
  sessions?: Session[];
  /** Today's weekday, so the rest day can be named rather than implied. */
  today: number;
  /**
   * What today is already planned as, on a training day.
   *
   * Not everybody's Monday is the same workout every week, so the list is
   * reachable with a plan on the day. The plan is the first card in it: it
   * used to be left out, because the button on Today starts it, and that made
   * changing your mind a Cancel instead of a tap.
   */
  planned?: { label: string; exercises: PlannedExercise[] };
  /** Start the planned workout as planned, which is not a one-off. */
  onStartPlanned?: () => void;
  /**
   * Rebuild today's plan from a sentence. The list reads it and hands back
   * the constraints with the line Today will show; the page applies them.
   */
  onAdjust?: (c: Constraints, line: string) => void;
  onPick: (choice: WorkoutChoice) => void;
  /** Log it lift by lift, with nothing planned. */
  onQuick?: () => void;
  onBack: () => void;
}) {
  const [adjusting, setAdjusting] = useState(false);
  /*
    A workout picked off this list used to start the moment it was tapped,
    which is fine for the plan she already knows and a guess for anything
    else: a saved "Legs and abs" from three weeks ago is a name, not a lineup
    she can see. So a tap opens it first, and Start is the second tap.
  */
  const [preview, setPreview] = useState<{ choice: WorkoutChoice; under?: string } | null>(null);
  /*
    Lifts she has taken off the preview. Held by id rather than as an edited
    copy of the lineup, so "put them back" is one line and the workout itself
    is never the thing being changed. Cleared when another workout is opened.
  */
  const [dropped, setDropped] = useState<string[]>([]);
  /** Opening or leaving a preview starts it whole again. */
  function openPreview(next: { choice: WorkoutChoice; under?: string } | null) {
    setDropped([]);
    setPreview(next);
  }
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);

  /*
    The read can be slow, and she is not frozen while it runs. If she has since
    left this screen (the list unmounted because something started), applying
    the answer would rebuild today's session and jump to Today underneath
    whatever she is now doing.
  */
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function submitAdjust() {
    const text = note.trim();
    if (!text || !onAdjust) return;
    setAsking(true);
    let read: Awaited<ReturnType<typeof readConstraints>>;
    try {
      read = await readConstraints(text);
    } finally {
      // Reset even if the read ever rejects, so the box is never stuck asking.
      setAsking(false);
    }
    if (!alive.current) return;
    onAdjust(read.constraints, adjustedLine(read.constraints, read.offline));
  }

  /*
    Closing the box with Cancel removes the focused control, which would drop
    focus to the page. Put it back on the button that opened the box, but only
    when the box was open a moment ago, so first mount does not take focus.
  */
  const adjustButton = useRef<HTMLButtonElement>(null);
  const wasAdjusting = useRef(false);
  useEffect(() => {
    if (wasAdjusting.current && !adjusting) adjustButton.current?.focus();
    wasAdjusting.current = adjusting;
  }, [adjusting]);

  /*
    A planned day with no lifts yet has nothing to start, so it gets no card
    and no "Or switch to": the list reads like the rest-day list. The card also
    needs a way to start, or its button would do nothing; with no handler it is
    not drawn rather than drawn dead.
  */
  const showPlanned = Boolean(planned && planned.exercises.length > 0 && onStartPlanned);

  const isPlanned = (lineup: PlannedExercise[]) =>
    Boolean(planned && sameLineup(planned.exercises, lineup));

  const mine = workouts.filter((w) => !isPlanned(w.exercises));
  const fromWeek = weekChoices(routines, workouts).filter((c) => !isPlanned(c.exercises));
  const fromLibrary = libraryChoices(
    dayLibrary,
    [
      ...workouts.map((w) => w.exercises),
      ...fromWeek.map((c) => c.exercises),
      ...(planned ? [planned.exercises] : []),
    ],
    (template) => TEMPLATES.find((t) => t.id === template)?.label
  );

  /*
    The app's own, built here rather than stored anywhere: the same generator
    the week is built from, for the level and equipment she has right now. A
    template with nothing behind it for her kit is dropped rather than offered
    as an empty day.

    Anything she already has above is left out. Being offered a generated leg
    day directly under her own leg day is the screen failing to notice which
    one she wants.
  */
  const hers = [
    ...(planned ? [planned.exercises] : []),
    ...workouts.map((w) => w.exercises),
    ...fromWeek.map((c) => c.exercises),
    ...fromLibrary.map((c) => c.exercises),
  ];
  const ours = TEMPLATES.map((t) => {
    const [built] = generateRoutine(
      profile.level,
      [today],
      profile.equipment,
      profile.favourites ?? [],
      [t.id]
    );
    return built?.exercises.length ? { template: t, exercises: built.exercises } : null;
  }).filter(
    (c): c is { template: (typeof TEMPLATES)[number]; exercises: PlannedExercise[] } =>
      c !== null && !hers.some((lineup) => sameLineup(lineup, c.exercises))
  );

  /** "Monday", "Monday and Friday", "Monday, Wednesday and Friday". */
  const onDays = (days: number[]) => {
    const names = days.map((d) => SHORT[d]);
    if (names.length < 2) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  };

  const lifts = (exercises: PlannedExercise[]) =>
    exercises.map((e) => nameOf(e.exerciseId)).join(", ");

  const Row = ({
    title,
    under,
    hint,
    exercises,
    onClick,
  }: {
    title: string;
    /** Where this came from: short, and set in the label style. */
    under?: string;
    /**
     * What the workout is, in the app's own words. A sentence, so it keeps
     * sentence case: the template hints are a line long, and a line of
     * uppercase is a wall rather than a caption.
     */
    hint?: string;
    exercises: PlannedExercise[];
    onClick: () => void;
  }) => (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Start ${title}: ${lifts(exercises)}`}
        disabled={asking}
        className="w-full rounded-2xl bg-card p-[18px] text-left transition-colors hover:bg-raise disabled:opacity-40"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="head text-head text-fg">{title}</span>
          <span className="tabular shrink-0 text-body text-dim">
            {count(exercises.length, "lift")}
          </span>
        </div>
        <span className="mt-1 block text-body leading-snug text-dim">{lifts(exercises)}</span>
        {under && <span className="label mt-2 block text-dim">{under}</span>}
        {hint && <span className="mt-2 block text-body leading-snug text-dim">{hint}</span>}
      </button>
    </li>
  );

  if (preview) {
    const { choice, under } = preview;
    /*
      What she will actually be handed, rather than what the workout stores.

      A saved lineup carries the sets and reps it was saved with; the session
      is built from her history, so the numbers on this screen were a different
      claim from the ones on the next one. A lift saved with no sets on it read
      "0 × 8" under a lift she has done for months.
    */
    const shapeOf = (e: PlannedExercise) => {
      const t = sessionTarget(e.exerciseId, sessions, profile.level, e);
      return byId(e.exerciseId)?.cardio ? count(t.reps, "minute") : `${t.sets} × ${t.reps}`;
    };
    const lineup = dropped.length
      ? choice.exercises.filter((e) => !dropped.includes(e.exerciseId))
      : choice.exercises;
    return (
      <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-6 pb-10 pt-12">
        <div className="flex items-start justify-between gap-4">
          <p className="label text-cyan">Just today</p>
          <button
            type="button"
            onClick={() => openPreview(null)}
            className="head tap -mt-0.5 shrink-0 text-body text-cyan transition-opacity hover:opacity-70"
          >
            Back
          </button>
        </div>
        <h1 className="statement mt-2 text-figure text-fg">{choice.label}</h1>
        <p className="mt-1 text-emphasis text-dim">
          {count(lineup.length, "lift")}
          {under ? ` · ${under}` : ""}
        </p>

        {/*
          Editable here because here is where she reads it. The list was a
          statement to accept or go back from, so "this one, without the leg
          press" meant starting it and skipping a lift in the session, or going
          to the editor and changing the workout itself for every week after
          this one. Neither is what she meant.
        */}
        <ul className="mt-6 overflow-hidden rounded-2xl bg-card">
          {lineup.map((e) => (
            <LiftRow
              key={e.exerciseId}
              name={nameOf(e.exerciseId)}
              shape={shapeOf(e)}
              onRemove={() => setDropped((list) => [...list, e.exerciseId])}
            />
          ))}
        </ul>
        {dropped.length > 0 ? (
          <div className="mt-3 flex items-baseline justify-between gap-3">
            <p className="text-body leading-snug text-dim">
              {count(dropped.length, "lift")} off, just for today. {choice.label} keeps them.
            </p>
            <button
              type="button"
              onClick={() => setDropped([])}
              className="head tap shrink-0 text-body text-cyan transition-opacity hover:opacity-70"
            >
              Undo
            </button>
          </div>
        ) : (
          <p className="mt-3 text-body leading-snug text-dim">
            Your week stays as it is. The weights come from what you lifted last time, and
            you can slide a lift off for today.
          </p>
        )}

        <div className="mt-auto pt-8">
          <Pill
            onClick={() => onPick({ ...choice, exercises: lineup })}
            disabled={lineup.length === 0}
          >
            Start workout
          </Pill>
          {lineup.length === 0 && (
            <p className="mt-2.5 text-center text-body text-dim">
              Nothing left to do. Put one back, or go and pick something else.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-6 pb-10 pt-12">
      <div className="flex items-start justify-between gap-4">
        <p className="label text-cyan">
          {planned ? SHORT[today] : `${SHORT[today]} is a rest day`}
        </p>
        {/*
          Stays live while asking. Cancel means "never mind": leaving unmounts
          the list, and the unmount guard drops the late answer, so a slow
          request can never strand her on a greyed screen.
        */}
        <button
          type="button"
          onClick={onBack}
          className="head tap -mt-0.5 shrink-0 text-body text-cyan transition-opacity hover:opacity-70"
        >
          Cancel
        </button>
      </div>

      <h1 className="statement mt-2 text-figure leading-none text-fg">What are you doing?</h1>
      <p className="mt-2 text-body leading-snug text-dim">
        {planned
          ? `Whatever you pick is just today. ${SHORT[today]} is still ${planned.label} next week.`
          : "Training today does not move your week. Whatever you pick is a one-off, and tomorrow is still whatever it was."}
      </p>

      {planned && showPlanned && (
        <section className="mt-6">
          <div className="rounded-2xl border-[1.5px] border-cyan bg-card">
            <button
              type="button"
              onClick={onStartPlanned}
              disabled={asking}
              className="w-full p-[18px] text-left disabled:opacity-40"
            >
              {/* A verb in front of the visible text, so the name still contains what is shown. */}
              <span className="sr-only">Start </span>
              {/*
                Tapping the plan starts it, which is the one-tap way back to
                it. That used to be said only to a screen reader; the word is
                on the card now, so the card says what it does.
              */}
              <span className="flex items-center justify-between gap-3">
                <span className="label inline-block rounded-full border border-cyan px-2 py-0.5 text-cyan">
                  Planned for today
                </span>
                <span aria-hidden className="head text-body text-cyan">
                  Start
                </span>
              </span>
              <span className="mt-2.5 flex items-baseline justify-between gap-3">
                <span className="head text-head text-fg">{planned.label}</span>
                <span className="tabular shrink-0 text-body text-dim">
                  {count(planned.exercises.length, "lift")}
                </span>
              </span>
              <span className="mt-1 block text-body leading-snug text-dim">{lifts(planned.exercises)}</span>
            </button>
            {onAdjust && (
              <div className="mx-[18px] border-t border-line pb-[18px] pt-3">
                {adjusting ? (
                  <>
                    <label htmlFor="adjust-note" className="label block text-dim">
                      What&apos;s different today?
                    </label>
                    <textarea
                      id="adjust-note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      autoFocus
                      placeholder="I'm working from home, no machines, only dumbbells"
                      className="mt-2.5 w-full resize-none rounded-xl bg-raise p-3.5 text-emphasis text-fg placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-cyan"
                    />
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void submitAdjust()}
                        disabled={asking || !note.trim()}
                        className="head h-12 flex-1 rounded-full border border-line-strong text-body text-cyan transition-opacity disabled:opacity-40"
                      >
                        {asking ? "Rebuilding…" : "Rebuild today"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdjusting(false)}
                        disabled={asking}
                        className="head h-12 shrink-0 px-4 text-body text-dim transition-colors hover:text-fg disabled:opacity-40"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    ref={adjustButton}
                    onClick={() => setAdjusting(true)}
                    className="head tap text-body text-cyan transition-opacity hover:opacity-70"
                  >
                    Adjust it for today
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {showPlanned && <p className="label mt-8 text-dim">Or switch to</p>}

      {mine.length > 0 && (
        <section className="mt-6">
          <p className="label text-dim">Custom workouts</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {mine.map((w) => (
              <Row
                key={w.id}
                title={w.name}
                under="Saved by you"
                exercises={w.exercises}
                onClick={() =>
                  openPreview({
                    choice: {
                      label: w.name,
                      exercises: w.exercises,
                      template: w.template,
                      workoutId: w.id,
                    },
                    under: "Saved by you",
                  })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {fromWeek.length > 0 && (
        <section className="mt-6">
          <p className="label text-dim">From your week</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {fromWeek.map((c) => (
              <Row
                key={c.days.join("-")}
                title={c.label}
                under={`Your ${onDays(c.days)}`}
                exercises={c.exercises}
                onClick={() =>
                  openPreview({
                    choice: { label: c.label, exercises: c.exercises, template: c.template },
                    under: `Your ${onDays(c.days)}`,
                  })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {fromLibrary.length > 0 && (
        <section className="mt-6">
          <p className="label text-dim">You used to do</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {fromLibrary.map((c) => (
              <Row
                key={c.template}
                title={c.label}
                under="Not in your week any more"
                exercises={c.exercises}
                onClick={() =>
                  openPreview({
                    choice: { label: c.label, exercises: c.exercises, template: c.template },
                    under: "Not in your week any more",
                  })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {ours.length > 0 && (
        <section className="mt-6">
          <p className="label text-dim">{showPlanned ? "One of ours" : "Or one of ours"}</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {ours.map((c) => (
              <Row
                key={c.template.id}
                title={c.template.label}
                hint={c.template.hint}
                exercises={c.exercises}
                onClick={() =>
                  openPreview({
                    choice: { label: c.template.label, exercises: c.exercises, template: c.template.id },
                    under: c.template.hint,
                  })
                }
              />
            ))}
          </ul>
        </section>
      )}

      {/*
        Last, because it is the answer when none of the above is: nothing
        planned, pick each lift as you reach it. It is a row rather than a
        button under the list so that it reads as one of the choices, which is
        what it is, rather than as the way out of making one.
      */}
      {onQuick && (
        <section className="mt-6">
          <p className="label text-dim">{showPlanned ? "Nothing planned" : "Or nothing planned"}</p>
          <ul className="mt-2.5">
            <li>
              <button
                type="button"
                onClick={onQuick}
                disabled={asking}
                className="w-full rounded-2xl bg-card p-[18px] text-left transition-colors hover:bg-raise disabled:opacity-40"
              >
                <span className="head block text-head text-fg">Log as you go</span>
                <span className="mt-1 block text-body leading-snug text-dim">
                  Start empty and pick each lift as you get to it. Nothing decided up front.
                </span>
              </button>
            </li>
          </ul>
        </section>
      )}
    </main>
  );
}
