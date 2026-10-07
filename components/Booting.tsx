import Bull from "./Bull";

/**
 * The initial HTML, before local data is available. CSS gives the bull a
 * small warm-up movement while the bundle arrives. The sweep is indeterminate:
 * it does not imply measured progress, and never delays the ready screen.
 */
export default function Booting() {
  return (
    <main
      className="boot-screen"
      aria-busy="true"
      aria-label="Opening HabitaBull"
    >
      <p className="boot-eyebrow label text-cyan">Your lifting companion</p>
      <div className="boot-stage" aria-hidden="true">
        <div className="boot-disc" />
        <svg className="boot-orbit" viewBox="0 0 300 284" fill="none">
          <ellipse cx="150" cy="145" rx="130" ry="105" transform="rotate(-28 150 145)" />
          <path d="M33 232h38M52 213v38M242 53h24M254 41v24" />
        </svg>
        <div className="boot-shadow" />
        <div className="boot-mark">
          <Bull size={184} />
        </div>
      </div>
      <div className="boot-name">
        <p className="statement boot-wordmark">HabitaBull</p>
        <p className="boot-tagline">Built for coming back.</p>
      </div>
      <div className="boot-status" role="status">
        <span className="boot-track" aria-hidden="true"><span /></span>
        <span>Opening your space</span>
      </div>
    </main>
  );
}
