// The daily challenge: the date in Israel picks the course and the goal, so everyone in the world gets the same one.
const ZONE = 'Asia/Jerusalem', format = (loc, o) => new Intl.DateTimeFormat(loc, { timeZone: ZONE, ...o });
const DAY = format('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }), LABEL = format('en-GB', { day: 'numeric', month: 'long' }), CLOCK = format('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function hash(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; }

export function challenge(now = new Date()) {
  const day = DAY.format(now), goal = 800 + hash(`goal ${day}`) % 8 * 100;
  return { day, label: LABEL.format(now), seed: hash(`course ${day}`), goal, bonus: goal / 20 };
}
export function timeLeft(now = new Date()) {
  const [h, m] = CLOCK.format(now).split(':').map(Number), left = 1440 - h * 60 - m;
  return left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left}m`;
}
