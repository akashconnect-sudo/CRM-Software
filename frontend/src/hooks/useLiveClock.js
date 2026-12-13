import { useEffect, useState } from 'react';

const TZ = 'Asia/Kolkata';

function readClock(now = new Date()) {
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: TZ,
  }).format(now);

  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hour12: false,
      timeZone: TZ,
    }).format(now)
  );

  let phase = 'Evening';
  if (hour < 12) phase = 'Morning';
  else if (hour < 17) phase = 'Afternoon';
  else if (hour < 21) phase = 'Evening';
  else phase = 'Night';

  return { time, phase, hour };
}

/** Live IST clock — ticks every second without a page refresh. */
export function useLiveClock() {
  const [clock, setClock] = useState(() => readClock());

  useEffect(() => {
    let id = 0;
    const tick = () => setClock(readClock());
    tick();
    id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return clock;
}
