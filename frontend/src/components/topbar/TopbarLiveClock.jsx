import { useLiveClock } from '../../hooks/useLiveClock';

/**
 * Professional IST live clock for the topbar rail.
 * Single-line time + zone — no casual phase copy.
 */
export default function TopbarLiveClock() {
  const clock = useLiveClock();

  return (
    <div
      className="topbar-clock"
      aria-live="polite"
      aria-label={`India Standard Time ${clock.time}, ${clock.phase}`}
      title={`${clock.phase} · IST`}
    >
      <span className="topbar-clock__live" aria-hidden="true" />
      <time className="topbar-clock__time" dateTime={clock.time}>
        {clock.time}
      </time>
      <span className="topbar-clock__sep" aria-hidden="true" />
      <span className="topbar-clock__tz">IST</span>
    </div>
  );
}
