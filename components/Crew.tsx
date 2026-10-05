"use client";

import { useCallback, useEffect, useState } from "react";
import Bull, { BULL } from "./Bull";
import { Pill } from "./ui";
import CrewPost from "./CrewPost";
import FriendSheet from "./FriendSheet";
import {
  createCrew,
  crewCode,
  enabled,
  fetchCrew,
  fetchFeed,
  joinCrew,
  leaveCrew,
  type CrewMember,
  type CrewPhoto,
  type SharedDay,
} from "@/lib/cloud";
import {
  challengeDone,
  challengePercent,
  daysLeftInMonth,
  defaultTarget,
} from "@/lib/crew";
import { formatCode, isValidCode } from "@/lib/joincode";
import type { Challenge, Profile, Session } from "@/lib/types";
import { count } from "@/lib/plural";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * What replaced the leaderboard.
 *
 * Miles, the Competitor (deck p21), wants something to be ahead of. The 2023
 * flow gave him a leaderboard (p27, lo-fi p37) and the redesign took it away on
 * purpose: ranked by absolute load it shames the beginner the whole deck was
 * written for, and beginners quit ladders. What replaces it is the Miro
 * sticky's "different challenge every month" — a target rather than a ranking.
 *
 * A crew is joined by typing a code somebody read out, not by making an
 * account — there is no password anywhere in this product. What a crew can see
 * is deliberately thin: who trained on which day, and a photo if that person
 * chose to share it. Never a weight, never an order.
 *
 * All of it disappears when no backend is configured. The app was built to work
 * for one person offline and that stays the mode that always works.
 */
export default function Crew({
  profile,
  sessions,
  challenge,
  onChallenge,
  onProfile,
  crewPreview,
  feedPreview,
  unreachablePreview,
  onCopyWorkout,
}: {
  profile: Profile;
  sessions: Session[];
  challenge: Challenge;
  onChallenge: (c: Challenge) => void;
  onProfile?: (p: Profile) => void;
  /** Supplied instead of fetched, so /frames can show a crew statically. */
  crewPreview?: { code: string | null; members: CrewMember[] };
  /** Supplied instead of fetched, so /frames can show posts statically. */
  feedPreview?: CrewPhoto[];
  /** Forces the no-signal state, which otherwise needs a failed fetch to see. */
  unreachablePreview?: boolean;
  /** Take one of their days into her own week. */
  onCopyWorkout?: (day: SharedDay, from: string) => void;
}) {
  const [shared, setShared] = useState<"idle" | "copied" | "failed">("idle");
  const [code, setCode] = useState<string | null>(crewPreview?.code ?? null);
  const [roster, setRoster] = useState<CrewMember[]>(crewPreview?.members ?? []);
  const [feed, setFeed] = useState<CrewPhoto[]>(feedPreview ?? []);
  const [open, setOpen] = useState<CrewPhoto | null>(null);
  const [friend, setFriend] = useState<CrewMember | null>(null);
  const [entry, setEntry] = useState("");
  const [trouble, setTrouble] = useState<"none" | "no-such-crew" | "unreachable">("none");
  const [busy, setBusy] = useState(false);
  /*
    The target's −/+ used to sit open under the bar on every visit, which is a
    settings row answering a question asked once a month. Progress is what she
    comes here to see; the stepper waits behind Change, the way the goal and
    the reason on Today wait behind theirs.
  */
  const [adjusting, setAdjusting] = useState(false);

  /*
    Whether the crew could not be reached, as opposed to not existing.

    Underground these look identical from here: the request fails, the roster
    comes back empty, and the screen said "Just you, for now." to somebody with
    five people in her crew. That is the app inventing a fact about her life
    out of a dropped connection.

    The cached join code tells the two apart. It is written when she joins and
    cleared when she leaves, so a code with no reachable crew behind it means
    the network failed, not that everyone left.
  */
  const [unreachable, setUnreachable] = useState(Boolean(unreachablePreview));

  const load = useCallback(() => {
    // The no-signal preview has to stop the fetch too, not just seed the flag:
    // a build with the crew enabled would resolve the request and reset it.
    if (crewPreview || unreachablePreview || !enabled()) return;
    fetchCrew().then((res) => {
      setUnreachable(res === null && Boolean(crewCode()));
      if (!res) return;
      setCode(res.code);
      setRoster(res.members);
    });
    fetchFeed().then((res) => setFeed(res?.photos ?? []));
  }, [crewPreview, unreachablePreview]);

  useEffect(load, [load]);

  async function doJoin() {
    if (busy) return;
    setBusy(true);
    const res = await joinCrew(entry, profile.name);
    setBusy(false);
    if (!res.ok) {
      // Only a 404 means the code was wrong. Anything else is our problem and
      // should not be described as hers.
      setTrouble(res.status === 404 ? "no-such-crew" : "unreachable");
      return;
    }
    setTrouble("none");
    setEntry("");
    load();
  }

  async function doCreate() {
    if (busy) return;
    setBusy(true);
    const res = await createCrew(profile.name);
    setBusy(false);
    if (res.ok) {
      setTrouble("none");
      load();
    } else {
      setTrouble("unreachable");
    }
  }

  async function doLeave() {
    if (busy) return;
    setBusy(true);
    await leaveCrew();
    setBusy(false);
    setCode(null);
    setRoster([]);
  }

  const now = new Date();
  // Monday, so "this week" means the same thing here as on the calendar.
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const weekStart = iso(monday);
  const todayIso = iso(now);
  // Monday-first, matching the calendar and the home screen's week strip.
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { iso: iso(d) };
  });
  const meId = roster.find((m) => m.mine)?.id ?? null;

  const dayLabel = (d: string) => {
    if (d === todayIso) return "Today";
    const date = new Date(d + "T00:00:00");
    return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  };

  async function copyCode() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(formatCode(code));
      setShared("copied");
    } catch {
      setShared("idle");
    }
  }

  const done = challengeDone(sessions, challenge);
  const pct = challengePercent(done, challenge.target);
  const left = Math.max(0, challenge.target - done);
  const daysLeft = daysLeftInMonth(now);
  const monthName = MONTHS[Number(challenge.month.slice(5, 7)) - 1];
  const suggested = defaultTarget(profile.trainingDays, now.getFullYear(), now.getMonth());

  const bump = (n: number) =>
    onChallenge({ ...challenge, target: Math.max(1, challenge.target + n) });

  async function share() {
    const text = code
      ? `I'm doing ${count(challenge.target, "session")} in ${monthName} on HabitaBull. Join my crew with ${formatCode(code)}.`
      : `I'm doing ${count(challenge.target, "session")} in ${monthName} on HabitaBull. Come do it with me.`;
    const url = typeof window === "undefined" ? "" : window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({ title: "HabitaBull", text, url });
        setShared("idle");
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShared("copied");
    } catch {
      // A cancelled share throws the same as a failed one; say nothing rather
      // than accusing someone of an error they did on purpose.
      setShared("idle");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-6 pb-10 pt-12">
      <div className="flex items-start justify-between gap-4">
        <p className="label text-cyan">Your crew</p>
      </div>

      <h1 className="statement mt-2 text-figure text-fg">
        {unreachable
          ? "Can't reach your crew."
          : roster.length > 1
            ? `${roster.length} of you.`
            : "Just you, for now."}
      </h1>
      {unreachable && (
        <p className="mt-1.5 text-emphasis text-dim">
          No signal down here. Your own training is still being kept, and they will
          see it when you are back up.
        </p>
      )}
      {/*
        Somebody is here either way, and he is the one who does not know.

        He used to be hidden exactly when the crew could not be reached, which
        is the moment a person most needs telling that the app is the thing
        that failed and not them.
      */}
      {(unreachable || roster.length <= 1) && (
        <div className="mt-4 flex justify-center">
          <Bull size={BULL.companion} pose={unreachable ? "confused" : undefined} />
        </div>
      )}
      {/* The promise about how the crew works, which is not the thing to say
          to somebody who cannot reach it. */}
      {!unreachable && (
        <p className="mt-1.5 text-emphasis text-dim">
          No rankings. No weights. Just who turned up.
        </p>
      )}

      <section className="mt-6 rounded-2xl bg-card p-[18px]">
        <div className="flex items-baseline justify-between gap-3">
          <p className="label text-dim">This month</p>
          <button
            type="button"
            onClick={() => setAdjusting(!adjusting)}
            aria-expanded={adjusting}
            className="head tap shrink-0 text-body text-cyan transition-opacity hover:opacity-70"
          >
            {adjusting ? "Done" : "Change"}
          </button>
        </div>
        {/*
          A target, so it says aiming: "13 sessions in October." with a full
          stop read as 13 done. Head size, because the crew's own line above is
          this screen's headline and at 32px this was a second one.
        */}
        <p className="head mt-2 text-head leading-tight text-fg">
          Aiming for {challenge.target} {challenge.target === 1 ? "session" : "sessions"} in {monthName}.
        </p>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-raise" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${done} of ${count(challenge.target, "session")} this month`}>
          <div
            className="h-full w-full origin-left rounded-full bg-done transition-transform duration-deliberate ease-[cubic-bezier(0.25,1,0.5,1)]"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>

        <div className="mt-2.5 flex items-baseline justify-between gap-3">
          <span className="tabular text-body text-dim">
            {done} done{left > 0 && ` · ${left} to go`}
          </span>
          <span className="tabular shrink-0 text-body text-dim">
            {daysLeft} {daysLeft === 1 ? "day" : "days"} left
          </span>
        </div>

        <p className="mt-3 text-body text-dim">
          {left === 0
            ? "Target met. The rest of the month is yours."
            : left <= daysLeft
              ? "Still on for it."
              : "More sessions than days left. Lower it and keep it real."}
        </p>

        {adjusting && (
        <div className="rise mt-4 flex items-center gap-2.5 border-t border-line pt-4">
          <span className="flex-1 text-body text-dim">
            Sessions this month
            {/*
              The hint below was `dim/70`, which is 3.78:1 on this card. It is
              already a step down by size; it does not need to be a step down
              in colour as well, and this palette could not afford it.

              It is a button now rather than a sentence: "your schedule says
              14" was telling her the right number and then making her press
              minus until she reached it.
            */}
            {challenge.target !== suggested && (
              <span className="block">
                <button
                  type="button"
                  onClick={() => onChallenge({ ...challenge, target: suggested })}
                  className="head tap text-caption text-cyan transition-opacity hover:opacity-70"
                >
                  Use your schedule: {suggested}
                </button>
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => bump(-1)}
            disabled={challenge.target <= 1}
            aria-label="Lower the target"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raise text-head leading-none text-cyan transition-colors hover:bg-line disabled:opacity-30"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => bump(1)}
            aria-label="Raise the target"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-raise text-head leading-none text-cyan transition-colors hover:bg-line"
          >
            +
          </button>
        </div>
        )}
      </section>

      {/*
        With no backend this says plainly what it does not have. A screen full
        of people who do not exist is worse than one that admits it.
      */}
      {!enabled() && !crewPreview ? (
        <section className="mt-2.5 rounded-2xl bg-card p-[18px]">
          <p className="label text-dim">Nobody here yet</p>
          <p className="mt-2 text-emphasis leading-snug text-fg">
            When someone joins, you&apos;ll see whether they trained. Not what they lifted.
          </p>
        </section>
      ) : code ? (
        <>
          {/*
            A week each, drawn the same way as "This week" on the home screen,
            because it is the same fact about the same seven days.

            It used to read "1 this week" / "1 this week" / "not yet this week",
            which is a leaderboard with extra steps — a column of counts sorts
            itself in the reader's head no matter what the subtitle above it
            promises. Dots carry rhythm without carrying a score: you can see
            that Maya trains Monday and Thursday and that Sam has had a quiet
            week, and there is no number to be behind on.
          */}
          <section className="mt-2.5 rounded-2xl bg-card p-[18px]">
            <div className="flex items-baseline justify-between gap-3">
              <p className="label text-dim">Who&apos;s in</p>
              <p className="tabular head shrink-0 text-body text-cyan">{formatCode(code)}</p>
            </div>

            {/* Labelled once, not per person: seven identical rows of letters
                would be noise, and one row orients all of them. */}
            <ul className="mt-3 flex gap-1.5" aria-hidden>
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <li key={i} className="flex-1 text-center text-caption text-dim">
                  {d}
                </li>
              ))}
            </ul>

            <ul className="mt-2 flex flex-col gap-4">
              {roster.map((m) => {
                const trainedToday = m.days.includes(todayIso);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setFriend(m)}
                      // 26px as drawn — the line box of the name and nothing
                      // else, well under the 44px floor this app enforces
                      // everywhere else. Padding grows the target and the
                      // matching negative margin gives the space back, so the
                      // row sits exactly where it did. Same trick as `.tap`,
                      // inline because that helper forces inline-flex and this
                      // row needs to stay a full-width flex container.
                      className="-my-2.5 flex w-full items-baseline justify-between gap-3 py-2.5 text-left"
                    >
                      <span className="head truncate text-emphasis text-fg">
                        {m.name}
                        {m.id === meId && <span className="text-dim"> · you</span>}
                      </span>
                      {trainedToday ? (
                        <span className="head shrink-0 text-body text-done">in today</span>
                      ) : (
                        <span className="head shrink-0 text-body text-cyan">See</span>
                      )}
                    </button>
                    <ul className="mt-2 flex gap-1.5" aria-hidden>
                      {weekDays.map((d) => (
                        <li
                          key={d.iso}
                          className={`h-2.5 flex-1 rounded-full ${
                            m.days.includes(d.iso)
                              ? "bg-done"
                              : d.iso === todayIso
                                ? "bg-line-strong"
                                : "bg-raise"
                          }`}
                        />
                      ))}
                    </ul>
                    {/*
                      The dots are the sighted version of this; the sentence is
                      the whole thing for anybody using a screen reader, so it
                      is the one place the count is read as words. It said
                      "trained 1 times this week" — `count` exists for exactly
                      this and was already imported here.
                    */}
                    <p className="sr-only">
                      {m.name} trained {count(m.days.filter((d) => d >= weekStart).length, "time")} this
                      week.
                    </p>
                  </li>
                );
              })}
            </ul>

            {/* The off switch, where the thing it governs is visible. */}
            <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-line pt-3.5">
              <input
                type="checkbox"
                checked={profile.shareWeek !== false}
                onChange={(e) => onProfile?.({ ...profile, shareWeek: e.target.checked })}
                className="peer h-5 w-5 shrink-0 appearance-none rounded-xl border-2 border-line-strong bg-transparent transition-colors checked:border-cyan checked:bg-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              />
              <span
                aria-hidden
                className="pointer-events-none -ml-[29px] mr-[9px] h-5 w-5 shrink-0 text-center text-caption leading-5 text-ground opacity-0 peer-checked:opacity-100"
              >
                ✓
              </span>
              <span className="flex-1 text-body leading-snug text-dim">
                Let them copy your week. Which lifts, never how much.
              </span>
            </label>
          </section>

          {/*
            What they posted. A photo used to be reachable only by opening the
            exact calendar day it was taken on, which means guessing when
            somebody trained in order to find out that they did.

            Photo, name, and their own words — a caption here is the note they
            wrote after the session, not something composed for an audience.
            No counts on the tiles: the number of likes is not what this is for.
            Rows divided by hairlines, not panels on the card: a panel inside a
            card is a card inside a card.
          */}
          {feed.length > 0 && (
            <section className="mt-2.5 rounded-2xl bg-card p-[18px]">
              <p className="label text-dim">What they posted</p>
              <ul className="mt-1.5 flex flex-col">
                {feed.map((p) => (
                  <li key={p.id} className="border-t border-line first:border-t-0">
                    <button
                      type="button"
                      onClick={() => setOpen(p)}
                      className="flex w-full items-center gap-3.5 py-3 text-left transition-opacity hover:opacity-80"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-16 w-[52px] shrink-0 rounded-xl object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="head block truncate text-emphasis text-fg">
                          {p.mine ? "You" : p.memberName}
                        </span>
                        <span className="mt-0.5 block truncate text-body text-dim">
                          {p.caption || dayLabel(p.day)}
                        </span>
                        {(p.likes > 0 || p.replies.length > 0) && (
                          <span className="mt-1 block text-caption text-cyan">
                            {[
                              p.likes > 0 && `${p.likes} ${p.likes === 1 ? "like" : "likes"}`,
                              p.replies.length > 0 &&
                                `${p.replies.length} ${p.replies.length === 1 ? "reply" : "replies"}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Adding someone is the point of the screen, not a footnote on it. */}
          <section className="mt-2.5 rounded-2xl bg-card p-[18px]">
            <p className="label text-dim">Add someone</p>
            <p className="mt-2 text-emphasis leading-snug text-fg">
              Read them the code, or send it.
            </p>
            <button
              type="button"
              onClick={() => void copyCode()}
              aria-label={`Copy the crew code ${formatCode(code)}`}
              className="tabular statement mt-3 w-full rounded-xl bg-raise py-4 text-center text-display tracking-[0.1em] text-cyan transition-colors hover:bg-line"
            >
              {formatCode(code)}
            </button>
            <div className="mt-2.5">
              <Pill variant="ghost" onClick={share}>
                Send the code
              </Pill>
            </div>
            {shared === "copied" && (
              <p role="status" className="mt-2.5 text-center text-body text-dim">
                Copied. Paste it wherever they&apos;ll see it.
              </p>
            )}
          </section>
        </>
      ) : (
        <section className="mt-2.5 rounded-2xl bg-card p-[18px]">
          <p className="label text-dim">Train with someone</p>
          <p className="mt-2 text-emphasis leading-snug text-fg">
            They&apos;ll see the days you trained and any photo you share. Nothing else.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void doJoin();
            }}
            className="mt-4 flex items-center gap-2.5"
          >
            <input
              value={entry}
              onChange={(e) => {
                setEntry(e.target.value.toUpperCase());
                setTrouble("none");
              }}
              maxLength={7}
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Their code"
              aria-label="A crew code"
              aria-invalid={trouble === "no-such-crew"}
              className="tabular min-w-0 flex-1 rounded-full bg-raise px-[18px] py-3 text-emphasis tracking-[0.12em] text-fg placeholder:tracking-normal placeholder:text-dim focus:outline-none focus:ring-2 focus:ring-cyan"
            />
            {/*
              An outline until there is a code to join with, then this screen's
              one fill. It was cyan at 30% while empty, which read as broken and
              left the unrelated Send pill below as the strongest thing here.
            */}
            <button
              type="submit"
              disabled={!isValidCode(entry) || busy}
              className={`head grid h-11 shrink-0 place-items-center rounded-full border px-5 text-body transition-colors duration-quick disabled:opacity-40 ${
                isValidCode(entry) ? "border-action bg-action text-ground" : "border-line-strong text-cyan"
              }`}
            >
              Join
            </button>
          </form>
          {trouble !== "none" && (
            <p role="status" className="mt-2 text-body text-dim">
              {trouble === "no-such-crew"
                ? "No crew with that code. Check a character and try again."
                : "Could not reach your crew just now. Your training is saved either way. Try again in a moment."}
            </p>
          )}

          {/* .tap's own margin beats a layered mt-*, so the spacing is on the wrapper. */}
          <div className="mt-5">
            <button
              type="button"
              onClick={() => void doCreate()}
              disabled={busy}
              className="head tap text-body text-cyan transition-opacity hover:opacity-70 disabled:opacity-40"
            >
              {busy ? "One moment…" : "Or start one and get a code"}
            </button>
          </div>
        </section>
      )}

      {friend && (
        <FriendSheet
          member={friend}
          onClose={() => setFriend(null)}
          onCopy={(d, name) => {
            setFriend(null);
            onCopyWorkout?.(d, name);
          }}
        />
      )}

      {open && (
        <CrewPost
          photo={open}
          preview={Boolean(feedPreview)}
          onClose={() => setOpen(null)}
          onChanged={load}
        />
      )}

      <div className="mt-auto pt-8">
        {/* Sharing lives in the Add someone card once there is a crew; a second
            copy of the same action down here was the screen asking twice. */}
        {!code && (
          <>
            <Pill variant="ghost" onClick={share}>
              Send this to someone
            </Pill>
            {shared === "copied" && (
              <p className="mt-2.5 text-center text-body text-dim">
                Copied. Paste it wherever they&apos;ll see it.
              </p>
            )}
          </>
        )}
        {code && (
          <button
            type="button"
            onClick={() => void doLeave()}
            disabled={busy}
            className="tap mx-auto mt-4 block text-body text-dim underline underline-offset-4 transition-colors hover:text-fg disabled:opacity-40"
          >
            Leave this crew
          </button>
        )}
      </div>
    </main>
  );
}
