"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import AfterWorkout from "@/components/AfterWorkout";
import Calendar from "@/components/Calendar";
import Crew from "@/components/Crew";
import CopyWorkout from "@/components/CopyWorkout";
import CrewPost from "@/components/CrewPost";
import FriendSheet from "@/components/FriendSheet";
import DayDetail from "@/components/DayDetail";
import ExerciseInfo from "@/components/ExerciseInfo";
import Finished from "@/components/Finished";
import GoalScreen from "@/components/GoalScreen";
import LoadTheBar from "@/components/LoadTheBar";
import LogSession from "@/components/LogSession";
import Onboarding from "@/components/Onboarding";
import Arrival from "@/components/Arrival";
import Booting from "@/components/Booting";
import Comeback from "@/components/Comeback";
import ImportWorkout from "@/components/ImportWorkout";
import PickWorkout from "@/components/PickWorkout";
import ProfileScreen from "@/components/Profile";
import Progress from "@/components/Progress";
import ProgressPhotos from "@/components/ProgressPhotos";
import RestTimer from "@/components/RestTimer";
import SetLogged from "@/components/SetLogged";
import RoutineEditor from "@/components/RoutineEditor";
import TabBar from "@/components/TabBar";
import Today from "@/components/Today";
import YourData from "@/components/YourData";
import WeekSetup from "@/components/WeekSetup";
import { challengeFor } from "@/lib/crew";
import type { Challenge } from "@/lib/types";
import * as f from "./fixtures";
import { weekStrip } from "@/lib/calendar";

/**
 * Every screen at once, on one page, with no flow to walk through.
 *
 * These are the real components rendered against stand-in data, not exported
 * images — so the gallery cannot drift out of date the way a folder of
 * screenshots does. Each frame is clipped to 390 × 844, which is the artboard
 * and the only size the app is designed at.
 *
 * `?shot=<n>` renders exactly one frame, bare, filling the viewport — no
 * caption, no rounded device, no gallery around it. That is how the stills in
 * redesign-screens/ are produced (see scripts/shoot.mjs), so a still is the
 * same render as the gallery rather than a photograph of it that ages badly.
 *
 * `&scroll=<px>` scrolls that frame before it is captured. A phone screen is
 * often taller than 844, and a still that can only ever show the top of one
 * leaves the bottom half of the app undocumented.
 */

/** The frame being captured and how far down, or null when the gallery shows. */
const Shot = createContext<{ n: string; scroll: number } | null>(null);

/*
  A week with training in it, for the rest-day arrival frame.

  The fixture history is generated on Mon/Wed/Fri and stops two days back, so
  on a Sunday or a Tuesday the current calendar week is genuinely empty and the
  beat correctly draws no dots. True of the app, unhelpful in a gallery whose
  job is to show the screen as designed, so this frame is pinned to the last
  completed week rather than to today.
*/
const bankedWeek = weekStrip(
  f.sessions,
  f.profile.trainingDays,
  // Back to the most recent Saturday, whatever day the gallery is opened on.
  new Date(Date.now() - ((new Date().getDay() + 1) % 7) * 864e5 - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
);

const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10);

function Frame({
  n,
  name,
  note,
  tab,
  children,
}: {
  n: string;
  name: string;
  note: string;
  /** Screens that sit at the top level carry the bar; modes do not. */
  tab?: "today" | "calendar" | "progress" | "crew" | "profile";
  children: ReactNode;
}) {
  const shot = useContext(Shot);

  // Capture mode: this frame alone, square-cornered, filling the viewport, so
  // the file is the screen and not a picture of a phone on a page.
  if (shot !== null) {
    if (shot.n !== n) return null;
    return <Captured n={n} scroll={shot.scroll} tab={tab}>{children}</Captured>;
  }

  return (
    <figure className="flex w-[390px] shrink-0 flex-col">
      <figcaption className="mb-2.5">
        <p className="label text-cyan">
          {n} · {name}
        </p>
        <p className="mt-1 text-caption leading-snug text-dim">{note}</p>
      </figcaption>
      <div className="relative h-[844px] w-[390px] overflow-hidden rounded-[28px] bg-ground shadow-[0_0_0_1px_var(--color-line),0_24px_48px_-16px_rgb(0_0_0/0.6)]">
        <div className="flex h-full w-full flex-col overflow-y-auto no-scrollbar">
          {children}
          {tab && <TabBar active={tab} onChange={f.noop} />}
        </div>
      </div>
    </figure>
  );
}

/** One frame, alone, scrolled to wherever the capture asked for. */
function Captured({
  n,
  scroll,
  tab,
  children,
}: {
  n: string;
  scroll: number;
  tab?: "today" | "calendar" | "progress" | "crew" | "profile";
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(scroll === 0);

  useEffect(() => {
    if (!box.current || scroll === 0) return;
    box.current.scrollTop = scroll;
    // The capture waits on data-ready, so a screenshot can never land between
    // the render and the scroll.
    requestAnimationFrame(() => setSettled(true));
  }, [scroll]);

  return (
    <div
      data-shot={n}
      data-ready={settled ? "yes" : "no"}
      className="flex h-[844px] w-[390px] flex-col overflow-hidden bg-ground"
    >
      <div ref={box} className="flex h-full w-full flex-col overflow-y-auto no-scrollbar">
        {children}
        {tab && <TabBar active={tab} onChange={f.noop} />}
      </div>
    </div>
  );
}

function NotBuilt({ n, name, why }: { n: string; name: string; why: string }) {
  if (useContext(Shot) !== null) return null;
  return (
    <figure className="flex w-[390px] shrink-0 flex-col">
      <figcaption className="mb-2.5">
        <p className="label text-dim">
          {n} · {name}
        </p>
        <p className="mt-1 text-caption leading-snug text-dim">{why}</p>
      </figcaption>
      <div className="grid h-[844px] w-[390px] place-items-center rounded-[28px] border border-dashed border-line-strong">
        <p className="statement px-10 text-center text-title text-dim">Not built</p>
      </div>
    </figure>
  );
}

function Group({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  // In capture mode the group is only a container; at most one child renders.
  if (useContext(Shot) !== null) return <>{children}</>;
  return (
    <section className="mt-14 first:mt-0">
      <h2 className="statement text-display text-fg">{title}</h2>
      <p className="mt-1 text-emphasis text-dim">{sub}</p>
      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-12">{children}</div>
    </section>
  );
}

/**
 * Every frame, declared once. The gallery and the still-capture route render
 * the same call, so a screenshot can never show a screen the gallery does not.
 */
function gallery(challenge: Challenge) {
  return (
    <>
          <Group title="Setup" sub="Two screens, then you lift.">
            <Frame n="00" name="Welcome" note="The 2023 cyan field, kept for exactly one screen. Dark-on-cyan is 8:1; the original white wordmark was 2.23:1.">
              <Onboarding onDone={f.noop} />
            </Frame>
            <Frame n="02" name="Why do you lift?" note="Deck p9 — I Am Sober asks why. Every suggestion is intrinsic on purpose; proposing the extrinsic frame would defeat the finding it came from.">
              <Onboarding onDone={f.noop} initialStep={1} />
            </Frame>
            <Frame n="03" name="Your week" note="After the first session, never before. Anchors rather than clock times — 106 days to form a habit against 154.">
              <WeekSetup profile={f.profile} onSave={f.noop} onSkip={f.noop} />
            </Frame>
          </Group>

          <Group title="The loop" sub="One action per screen, in the same place every time.">
            <Frame n="00b" name="Opening" note="A stronger opening composition: the bull warms up inside a cyan orbit, above a larger wordmark and the promise to make coming back easier. The small sweep is indeterminate, never a made-up percentage. Everything renders in the initial HTML and motion is CSS only; the screen leaves as soon as local data is ready, with no added hold. Reduced motion keeps the same composition still.">
              <Booting />
            </Frame>
            <Frame n="01a" name="Opening, on a training day" note="The first open of a calendar day, and only the first: someone reopening the app between sets is not here for a greeting. It names the day rather than saying &ldquo;today&rdquo;, arrives from below at 60ms a step, and the bull braces. Every line is an existing pool in voice.ts; no copy was written for this screen.">
              <Arrival mood="greet" seed={1} label="Push day" preview onDone={f.noop} />
            </Frame>
            <Frame n="01b" name="Opening, on a rest day" note="The same beat, told apart four ways and not one of them is colour: it comes down instead of rising, steps at 140ms instead of 60, the bull lies down with his eyes shut, and it looks the other way. A training day points at the day ahead; a rest day draws the week already banked, one session at a time, which is this product&rsquo;s whole argument said as a picture. Giving it a field of its own was refused, because there are two drenched screens here and spending that scarcity on the most frequent moment in the app would cost Welcome and the PR both of theirs.">
              <Arrival
                mood="rest"
                seed={0}
                nextDay="Monday"
                week={bankedWeek}
                preview
                onDone={f.noop}
              />
            </Frame>
            <Frame n="01" name="Today" tab="today" note="“Full body A”, not “Monday”. A weekday is not a description of a workout. One button, and Change beside the date for anything else.">
              <Today
                profile={f.profile}
                routine={f.routines[0]}
                sessions={f.sessions}
                today={today}
                goal={f.goal}
                onStart={f.noop}
                onQuick={f.noop}
                onPickWorkout={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="01h" name="Today · nothing on it yet" tab="today" note="A day types arrive blank now, so this is a real state rather than a broken one: Tuesday is Full body A, and which lifts is still an open question. Starting it would open a session with nothing in it, so the action is to go and answer that instead.">
              <Today
                profile={f.profile}
                routine={{ ...f.routines[0], exercises: [] }}
                sessions={f.sessions}
                today={today}
                goal={f.goal}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="04" name="Logging" note="56px steppers, one orange button, finished sets as a bar you can tap to correct.">
              <LogSession
                session={f.draft}
                history={f.sessions}
                profile={f.profile}
                onChange={f.noop}
                onAddCustom={f.noop}
                onFinish={f.noop}
                onExit={f.noop}
                onExercise={f.noop}
              />
            </Frame>
            <Frame n="04g" name="Logging · the first bar" note="Asked once, on the first barbell lift, with the bar in front of her. Onboarding stays two screens: somebody who has never loaded a bar has nothing to choose between at signup. Either answer sets the switch in Profile.">
              <LogSession
                session={f.draft}
                history={f.sessions}
                profile={f.profile}
                onProfile={f.noop}
                onChange={f.noop}
                onAddCustom={f.noop}
                onFinish={f.noop}
                onExit={f.noop}
                onExercise={f.noop}
              />
            </Frame>
            <Frame n="04e" name="Jump to" note="The session, in any order — and the two things you actually want when you open it. Swapping belongs here because here is where you find out the rack is taken; it disappears once a set is logged against a lift, since that set is a fact and swapping would either bin it or file it under a lift she did not do. Adding was reachable only after the last set of the last lift, so deciding mid-session to do one more thing meant finishing everything else first.">
              <LogSession
                session={f.draft}
                history={f.sessions}
                profile={f.profile}
                onChange={f.noop}
                onAddCustom={f.noop}
                onFinish={f.noop}
                onExit={f.noop}
                onExercise={f.noop}
                initialPicking
              />
            </Frame>
            <Frame n="04f" name="Quick workout" note="The day the plan has no useful opinion — a drop-in somewhere with different kit, a morning she already knows what she is doing, or a first session before anybody has agreed to a week, which is the finding the home screen is built on: people want to log a workout before they will set anything up. It opens genuinely empty rather than with a guess in it, and the picker is the screen rather than a sheet over one, because there is nothing behind it yet. From here it is a loop of two screens — log the lift, pick the next — and the orange button is the loop rather than the exit, since no plan has run out. Finishing it never writes the improvisation back over the day it fell on.">
              <LogSession
                session={f.quickDraft}
                history={f.sessions}
                profile={f.profile}
                onChange={f.noop}
                onAddCustom={f.noop}
                onFinish={f.noop}
                onExit={f.noop}
                onExercise={f.noop}
              />
            </Frame>
            <Frame n="04b" name="Set logged" note="The beat between tapping Log set and the rest timer. Not a loading page — the set is already written; this is the acknowledgement for a moment about to be spent resting anyway. ~650ms, tap to skip, and nothing at all under reduced motion.">
              <SetLogged summary="145 lb × 6" best={false} resting onSkip={f.noop} />
            </Frame>
            <Frame n="04c" name="Set logged · a best" note="The same beat when the set beats a real prior number: one step up, a larger disc in cyan for arrival rather than green for done, on the same dark ground. The floods stay with Welcome and the PR. Never on a first-ever log of a lift: a best has to have something to beat, or the word means nothing.">
              <SetLogged summary="150 lb × 6" best resting={false} onSkip={f.noop} />
            </Frame>
            <Frame
              n="04c2"
              name="Set logged · a lift you have never done"
              note="The middle rung, and the one that was missing. A first-ever log is not a best — there is nothing to beat, and saying otherwise is empty — but it is not routine either: it is the set every later session reads its weight, reps and sets back from, which is what the line underneath says."
            >
              <SetLogged
                summary="27.5 lb × 12"
                best={false}
                first
                lift="Cable Crossover"
                resting
                onSkip={f.noop}
              />
            </Frame>
            <Frame n="04d" name="Comeback" note="The one the product is built for: opening a workout after a week or more away. Retention is the unsolved problem and coming back is the skill, so returning gets its own beat before the first set — in cyan, the colour this system uses for arrival, with the bull doing the work rather than a badge. No day count, no 'you missed N days'; the gap is not a mark against anyone.">
              <Comeback seed={3} onDone={f.noop} />
            </Frame>
            <Frame n="03b" name="Import a workout" note="Paste a plan you already have — from notes, a coach, anywhere — and the model reads it into routines, validated against the real library. Lifts the app doesn't have are created as customs; weights are never taken from the text. You confirm before it saves.">
              <ImportWorkout profile={f.profile} onDone={f.noop} onCancel={f.noop} />
            </Frame>
            <Frame n="05" name="Rest" note="The 45 lb plate from the 2023 app icon, doing a job. It never nags and never advances on its own. Both corrections you make standing at the rack are here: change the lift that comes next, or change the weight on it.">
              <RestTimer
                seconds={120}
                nextExerciseId="deadlift"
                nextWeight={185}
                nextReps={5}
                weightStep={5}
                onPickNext={f.noop}
                onNextWeight={f.noop}
                onAddSet={f.noop}
                onDropSet={f.noop}
                canDropSet
                setsLeft={2}
                onDone={f.noop}
                onEnd={f.noop}
              />
            </Frame>
            <Frame n="05c" name="Training day · something else today" note="Change on Today opens this. The plan is the first card, outlined and tagged, so changing your mind is one tap rather than a Cancel, and adjusting it for a sore shoulder or a hotel gym happens on the card itself. Everything else is under Or switch to, and none of it moves the week.">
              <PickWorkout
                profile={f.profile}
                workouts={f.workouts}
                routines={f.routines}
                sessions={f.sessions}
                today={3}
                planned={{ label: f.routines[1].label, exercises: f.routines[1].exercises }}
                onStartPlanned={f.noop}
                onAdjust={f.noop}
                onPick={f.noop}
                onQuick={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="05b" name="Rest day · pick a workout" note="What &quot;train anyway&quot; asks now. It used to open whichever day came next in the rotation, which answers a question nobody asked: somebody training on a rest day has already decided to train and usually knows what. The list is hers rather than the library's, the workouts she saved by name first and then the days of her own week, which are the versions she shaped rather than the templates they came from. Whatever she picks is a one-off and never moves the week.">
              <PickWorkout
                profile={f.profile}
                workouts={f.workouts}
                routines={f.routines}
                sessions={f.sessions}
                /* A push day she shaped months ago and no longer trains. */
                dayLibrary={{
                  push: [
                    { exerciseId: "bench-press", sets: 4, reps: 6, weight: 105 },
                    { exerciseId: "overhead-press", sets: 3, reps: 8, weight: 65 },
                    { exerciseId: "dumbbell-fly", sets: 3, reps: 12, weight: 20 },
                  ],
                }}
                today={0}
                onPick={f.noop}
                onQuick={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="06" name="Personal record" note="The whole app inverts to orange. No confetti and no badge — the inversion is the celebration.">
              <Finished
                session={{
                  ...f.lastSession,
                  exercises: [
                    { exerciseId: "back-squat", sets: [{ weight: 150, reps: 6, done: true }] },
                  ],
                }}
                sessions={f.sessions}
                records={["back-squat"]}
                onHome={f.noop}
                offerGoal={false}
                onSetGoal={f.noop}
                onAddDetail={f.noop}
              />
            </Frame>
            <Frame n="09" name="Bull coach" note="The one screen where the mascot does literal work: he speaks the cue rather than standing next to it, and he faces it with a hoof up, showing rather than standing.">
              <ExerciseInfo
                exerciseId="back-squat"
                profile={f.profile}
                onProfile={f.noop}
                onBack={f.noop}
              />
            </Frame>
          </Group>

          <Group title="Coming back" sub="The part every other app skips.">
            <Frame n="01d" name="After a gap" tab="today" note="Her own words move above the primary action, and gain one line: “Still true. The gap does not undo it.”">
              <Today
                profile={f.profile}
                routine={f.routines[0]}
                sessions={f.lapsedSessions}
                today={today}
                goal={null}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="01c" name="Learned" tab="today" note="Behaviour beats intention. She says “after work”; the timestamps say otherwise, so it offers the correction.">
              <Today
                profile={f.driftProfile}
                routine={f.routines[0]}
                sessions={f.sessions}
                today={today}
                goal={null}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="01e" name="Today · with a crew" tab="today" note="The whole social layer, one line, on the screen the app opens to. A reply nobody finds is a reply nobody got. Renders nothing when there is nothing to say.">
              <Today
                profile={f.profile}
                routine={f.routines[0]}
                sessions={f.sessions}
                today={f.lastSession.date}
                goal={f.goal}
                crewPreview={f.crewDay}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="01f" name="Today · reason skipped" tab="today" note="The why is skippable, and skipping it used to leave the screen with nothing personal on it and no way back — the editor lived inside a card that did not render. It invites rather than requires: the reason only works if it is hers.">
              <Today
                profile={f.noReasonProfile}
                routine={f.routines[0]}
                sessions={[]}
                today={f.lastSession.date}
                goal={null}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="01g" name="Today · first run" tab="today" note="Onboarding generates a full-body week so nobody has to configure anything — but showing it as “Today's lifts” presented “Hip Thrust 20 lb” to someone who never asked for a hip thrust, and interview finding six is that people reject generic routines. The plan is a proposal until it is hers, so the orange logs a workout with no plan at all (finding one: people log before they set anything up), and building the week waits on the card below.">
              <Today
                profile={f.firstRunProfile}
                routine={f.routines[0]}
                sessions={[]}
                today={f.lastSession.date}
                goal={null}
                onStart={f.noop}
                onQuick={f.noop}
                onConstraints={f.noop}
                onExercise={f.noop}
                onProfile={f.noop}
                onSetUpWeek={f.noop}
                onEditRoutine={f.noop}
                onGoal={f.noop}
                onOpenDay={f.noop}
              />
            </Frame>
            <Frame n="16" name="After the workout" note="Optional and one tap away. The celebration is never gated behind a form.">
              <AfterWorkout
                session={{ ...f.lastSession, note: "Felt strong. Go up 5 lb next time." }}
                records={["back-squat"]}
                profile={f.profile}
                onProfile={f.noop}
                onSave={f.noop}
                onSkip={f.noop}
              />
            </Frame>
            <Frame
              n="16c"
              name="After the workout · into the workout you were doing"
              note="Starting one of her own workouts off the list is a one-off: the week does not move, which is what makes adding a lift at the rack safe. The cost was that the lift went nowhere — the session knew it was a one-off and nothing recorded what it was a one-off of. It does now, so the question can be asked here instead of rebuilt from memory in the editor afterwards."
            >
              <AfterWorkout
                session={{
                  ...f.lastSession,
                  label: "Leg day",
                  adapted: true,
                  workoutId: "own-leg-day-1",
                  note: undefined,
                  exercises: [
                    ...f.lastSession.exercises,
                    {
                      exerciseId: "cable-crossover",
                      sets: [
                        { weight: 25, reps: 12, done: true },
                        { weight: 25, reps: 12, done: true },
                        { weight: 27.5, reps: 10, done: true },
                      ],
                    },
                  ],
                }}
                records={[]}
                profile={f.profile}
                workouts={f.workouts}
                onAddToWorkout={f.noop}
                onProfile={f.noop}
                onSave={f.noop}
                onSkip={f.noop}
              />
            </Frame>
            <Frame
              n="16b"
              name="After the workout · keep this one?"
              note="A workout she made up as she went lives nowhere once this screen closes, because a quick session is deliberately not written back over the day it landed on. So this is where it is offered a name, and after that it can go on any day."
            >
              <AfterWorkout
                session={{
                  ...f.lastSession,
                  label: "Quick workout",
                  freestyle: true,
                  note: undefined,
                }}
                records={[]}
                profile={f.profile}
                workouts={f.workouts}
                onSaveWorkout={f.noop}
                onProfile={f.noop}
                onSave={f.noop}
                onSkip={f.noop}
              />
            </Frame>
          </Group>

          <Group title="The record" sub="Progress you can see, without a score attached to it.">
            <Frame n="08" name="Progress" tab="progress" note="Missed days drawn as absence, never as a red mark. Comebacks get their own colour and their own counter.">
              <Progress
                sessions={f.sessions}
                goal={f.goal}
                onGoal={f.noop}
                state={f.state}
                onImport={f.noop}
              />
            </Frame>
            <Frame n="08b" name="Profile" tab="profile" note="You, and the setup that is yours rather than today's. The name and the reason stay as they were; everything under them is a row with its value showing, so the screen is about one page and Rest is not three screens down.">
              <ProfileScreen
                profile={f.profile}
                state={f.state}
                today={f.today}
                onProfile={f.noop}
                onWeighIn={f.noop}
                onImport={f.noop}
                onEditPlan={f.noop}
                onEditWeek={f.noop}
                onOpenPlates={f.noop}
              />
            </Frame>
            <Frame n="08c" name="Profile · a row open" tab="profile" note="A row opens the same controls and the same explanation it always had, and closes whichever was open. Nothing about what a setting does is lost, only where it waits.">
              <ProfileScreen
                profile={f.profile}
                state={f.state}
                today={f.today}
                onProfile={f.noop}
                onWeighIn={f.noop}
                onImport={f.noop}
                onEditPlan={f.noop}
                onEditWeek={f.noop}
                onOpenPlates={f.noop}
                initialOpen="kit"
              />
            </Frame>
            <Frame n="08d" name="Load the bar" note="Opened from Profile, where it used to be a switch with one line under it, asking her to decide about a control she may never have seen. Now the real loader comes first with nothing riding on it: tap plates on and off and no set changes. The bar weight is the one thing here that saves, because it is a real setting that otherwise only turns up mid-workout. The switch sits under the demo and means what it meant in Profile.">
              <LoadTheBar profile={f.profile} onProfile={f.noop} onBack={f.noop} />
            </Frame>
            <Frame n="11" name="Calendar" tab="calendar" note="Weeks, not days. The Figma's “you're on fire” was cut — PRODUCT.md bans hustle language by name.">
              <Calendar
                profile={f.profile}
                sessions={f.sessions}
                routines={f.routines ?? []}
                onOpenDay={f.noop}
                onOpenPhotos={f.noop}
              />
            </Frame>
            <Frame n="11b" name="Progress photos" note="Opened from See all on the calendar's photo card, or from any thumbnail on it. Her first and latest side by side and uncropped, because a crop decides what a comparison is about and that is hers to decide. The gap between them is said in whole months and never rounded up. Everything else follows by month. Nothing on the page is scored or set beside anybody else's.">
              <ProgressPhotos preview={f.progressPhotos} onBack={f.noop} />
            </Frame>
            <Frame n="11c" name="A photo, opened" note="Whole, on the deepest ground, with its date and nothing laid over it. Arrows, arrow keys and a swipe move through time oldest-left, the way the calendar's months do. Compare with latest puts this one in the pair. Remove asks once more, because a photo has no undo.">
              <ProgressPhotos
                preview={f.progressPhotos}
                initialOpen={f.progressPhotos[3].id}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="17" name="Day detail" note="What you lifted, what you wrote, what you looked like. A rest day says so rather than apologising.">
              <DayDetail
                date={f.lastSession.date}
                session={{ ...f.lastSession, note: "Felt strong. Bar speed was good on the last set." }}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="17b" name="Day detail · with a crew" note="The same day once someone else is in it: who trained, their photo, and what they said about yours. Never a weight and never a rank.">
              <DayDetail
                date={f.lastSession.date}
                session={{ ...f.lastSession, note: "Felt strong. Bar speed was good on the last set." }}
                crewPreview={f.crewDay}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="—" name="Goal" note="One lift, one number, one date. Measured from where you started, so a slow week never subtracts.">
              <GoalScreen
                goal={f.goal}
                sessions={f.sessions}
                routines={f.routines}
                onSave={f.noop}
                onClear={f.noop}
                onBack={f.noop}
              />
            </Frame>
          </Group>

          <Group title="Control" sub="Yours to change, and honest about what it does not have.">
            <Frame n="18" name="Your data" note="One file with every session, note and photo. Import treats the file as hostile: malformed sessions and non-image data are dropped.">
              <div className="p-6">
                <YourData state={f.state} onImport={f.noop} />
              </div>
            </Frame>
            <Frame n="14" name="Edit the week" note="The deck's second journey. Until this existed, a plan you disagreed with was a plan you were stuck with.">
              <RoutineEditor
                profile={f.profile}
                routines={f.routines}
                onSave={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="14d" name="Edit the week · a blank day" note="Picking Leg day used to hand back five lifts the app had chosen, which reads as the answer rather than as a suggestion, and the people most likely to accept it are the ones least able to judge it. A day type arrives named and empty, and Autofill for me puts back exactly what the old automatic fill would have. Her own shaped version of a day type still returns untouched.">
              <RoutineEditor
                profile={f.profile}
                routines={[{ ...f.routines[0], label: "Leg day", template: "legs", exercises: [] }, ...f.routines.slice(1)]}
                onSave={f.noop}
                onBack={f.noop}
              />
            </Frame>
<Frame n="14b" name="Add a lift · search" note="One field, with the day's own lifts under it before anything is typed. It used to open on nine muscle chips, then a list, then three separate fields. Asking and adding a lift of your own only appear when a search finds nothing, using the words already typed; the model still only picks from lifts the day's muscles have, checked on the server.">
              <RoutineEditor
                initialAdding
                profile={f.profile}
                routines={f.routines}
                onSave={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame
              n="14e"
              name="Edit the week · her own workouts"
              note="Workouts she saved, above the seven shapes the app knows. Pressing a day type brings back a leg day; this brings back hers, and it is the only way one workout reaches two days without being rebuilt lift by lift."
            >
              <RoutineEditor
                profile={f.profile}
                routines={f.routines}
                workouts={f.workouts}
                onSaveWorkout={f.noop}
                onRemoveWorkout={f.noop}
                onSave={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="14c" name="Build the week · describe it" note="The model picks day shapes and nothing else — full body, push, legs — from the same seven the list shows. Every exercise, set, rep and weight then comes out of the rules engine, so the worst a bad answer can do is put leg day on a Wednesday.">
              <RoutineEditor
                initialDescribing
                profile={f.profile}
                routines={f.routines}
                onSave={f.noop}
                onBack={f.noop}
              />
            </Frame>
            <Frame n="10" name="Crew" tab="crew" note="A target, not a ranking, and no invented people. Beginners quit leaderboards, not gyms.">
              <Crew
                profile={f.profile}
                sessions={f.sessions}
                challenge={challenge}
                onChallenge={f.noop}
              />
            </Frame>
            <Frame n="10b" name="Crew · joined" note="Joined by a code somebody read out, never by an account. Days trained and nothing else — the schema has no column for a weight.">
              <Crew
                profile={f.profile}
                sessions={f.sessions}
                challenge={{ month: new Date().toISOString().slice(0, 7), target: 12 }}
                crewPreview={f.crew}
                onChallenge={f.noop}
              />
            </Frame>
            <Frame n="10h" name="Crew · no signal" tab="crew" note="He was hidden at exactly this moment, which is the one where somebody most needs telling that the app failed and not them. A failed fetch and a quiet day used to arrive as the same nothing.">
              <Crew
                profile={f.profile}
                sessions={f.sessions}
                challenge={{ month: new Date().toISOString().slice(0, 7), target: 12 }}
                unreachablePreview
                onChallenge={f.noop}
              />
            </Frame>
            <Frame n="10d" name="Crew · what they posted" tab="crew" note="A photo used to be reachable only by opening the exact calendar day it was taken on — you had to guess when somebody trained in order to find out that they did. Photo, name, and their own words: a caption here is the note written after the session, not a line composed for an audience.">
              <Crew
                profile={f.profile}
                sessions={f.sessions}
                challenge={{ month: new Date().toISOString().slice(0, 7), target: 12 }}
                crewPreview={f.crew}
                feedPreview={f.crewFeed}
                onChallenge={f.noop}
              />
            </Frame>
            <Frame n="10e" name="A post, opened" note="The whole interaction: say you saw it, or say something. Two counts on the screen and both are of people, never of weight. Replies read as a conversation rather than a comment section — there is no threading, because a gym app does not need a forum.">
              <div className="relative h-full w-full">
                <CrewPost photo={f.crewFeed[1]} preview framed onClose={f.noop} onChanged={f.noop} />
              </div>
            </Frame>
            <Frame n="10f" name="A friend, opened" note="Everything the server knows about somebody else, which is not much on purpose: the days they trained and a week they chose to publish. No weight, no rep, no total — the schema has no column for any of it, so this cannot become the leaderboard the 2023 flow had even by accident.">
              <div className="relative h-full w-full">
                <FriendSheet member={f.crew.members[1]} framed onClose={f.noop} onCopy={f.noop} />
              </div>
            </Frame>
            <Frame n="10g" name="Copy their workout" note="Copying is not importing. The lifts come across; every weight, set and rep is computed here by the same engine that would have built the day from scratch, for the level of the person copying. Handing a beginner a year-in lifter's loads is the leaderboard again in a different costume.">
              <CopyWorkout
                source={f.crew.members[1].plan![0]}
                from="Maya"
                routines={f.routines}
                profile={f.profile}
                onDone={f.noop}
                onCancel={f.noop}
              />
            </Frame>
            <Frame n="10c" name="Crew · join" note="Six characters with no O, I, L or U in the alphabet, because the failure mode is reading a code out across a gym floor.">
              <Crew
                profile={f.profile}
                sessions={f.sessions}
                challenge={{ month: new Date().toISOString().slice(0, 7), target: 12 }}
                crewPreview={{ code: null, members: [] }}
                onChallenge={f.noop}
              />
            </Frame>
          </Group>

          <Group title="Not in the app" sub="Frames from the Figma that no screen answers, said plainly rather than left blank.">
            <NotBuilt
              n="13"
              name="Workouts · past routines"
              why="A library of saved routines. Arguably solved already: routines are editable in place (14), so a separate library would be a second way to do one thing."
            />
            <NotBuilt
              n="12"
              name="Reminder"
              why="Built, but not as a screen. A web app cannot schedule a local notification — Notification Triggers never shipped and Web Push needs a server — so the reminder is a calendar event with an alarm, set from the calendar."
            />
          </Group>

          <p className="mt-16 max-w-[70ch] text-body text-dim">
            Photos are stored per browser, so the calendar and day-detail frames show their
            empty photo state here unless you have added some in this browser. The progress
            photos frames use flat stand-ins instead.
          </p>
    </>
  );
}

export default function Frames() {
  const [scale, setScale] = useState(1);
  const [shot, setShot] = useState<{ n: string; scroll: number } | null>(null);
  const challenge = challengeFor(f.profile, undefined);

  // Read on the client only: the page stays static, and there is no Suspense
  // boundary to add for one query parameter.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const n = q.get("shot");
    if (n !== null) setShot({ n, scroll: Number(q.get("scroll") ?? 0) || 0 });
  }, []);

  if (shot !== null) {
    return (
      <Shot.Provider value={shot}>
        <div className="fixed inset-0 z-50 bg-ground">{gallery(challenge)}</div>
      </Shot.Provider>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-deep">
      <div className="mx-auto max-w-[1600px] px-8 py-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label text-cyan">HabitaBull</p>
            <h1 className="statement mt-2 text-hero text-fg">Every screen at once</h1>
            <p className="mt-1.5 max-w-[62ch] text-emphasis text-dim">
              The real components against stand-in data — not exported images, so this cannot
              drift out of date. Each frame is clipped to 390 × 844, the only size the app is
              designed at. Screens scroll inside their own frame.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="label text-dim">Size</span>
            {[0.6, 0.8, 1].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScale(s)}
                aria-pressed={scale === s}
                className={`head h-11 rounded-full border px-4 text-body transition-colors ${
                  scale === s
                    ? "border-cyan bg-cyan text-ground"
                    : "border-line-strong text-dim hover:border-fg"
                }`}
              >
                {Math.round(s * 100)}%
              </button>
            ))}
          </div>
        </header>

        <div
          className="mt-10 origin-top-left"
          style={{ zoom: scale }}
        >
          {gallery(challenge)}
        </div>
      </div>
    </div>
  );
}
