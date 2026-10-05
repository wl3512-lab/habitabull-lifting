"use client";

import { useEffect, useRef, useState } from "react";
import { demoEmbedUrl, demoFor, demoWatchUrl } from "@/lib/exercise-demos";

/** No player or third-party request until she asks to watch. */
export default function ExerciseDemo({ exerciseId, name }: { exerciseId: string; name: string }) {
  const demo = demoFor(exerciseId);
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const watch = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!demo) return null;

  return (
    <section aria-label={`${name} video demo`} className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <button
          ref={watch}
          type="button"
          aria-expanded={open}
          disabled={!online}
          onClick={() => setOpen(true)}
          className="head flex min-h-11 items-center gap-2.5 text-body text-cyan disabled:text-dim"
        >
          <span aria-hidden="true">▷</span>
          {open ? "Video demo" : "Watch the demo"}
        </button>
        {open && (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              watch.current?.focus();
            }}
            className="head min-h-11 px-2 text-body text-cyan"
          >
            Close video
          </button>
        )}
      </div>

      {open && online && (
        <iframe
          title={`${name} demonstration by ${demo.creator}`}
          src={demoEmbedUrl(demo)}
          className="mt-2 aspect-video min-h-[200px] w-full rounded-xl border-0 bg-deep"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}

      {!online && (
        <p role="status" className="mt-1 text-body text-dim">
          Video needs an internet connection. The movement steps below are still available.
        </p>
      )}
      <p className="mt-1 text-caption text-dim">{demo.creator} · YouTube</p>
      {open && online && (
        <a
          href={demoWatchUrl(demo)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-11 items-center text-caption text-cyan underline underline-offset-4"
        >
          Open on YouTube ↗
        </a>
      )}
    </section>
  );
}
