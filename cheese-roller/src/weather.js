// Live weather and sun times for Tel Aviv, plus the test skies on keys 1-6.
import { clamp } from './logic.js';

const LAT = 32.08, LON = 34.81, TZ = 'Asia/Jerusalem', DAY = 86400000;
const URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&timezone=${encodeURIComponent(TZ)}`
  + '&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,precipitation&daily=sunrise,sunset&forecast_days=1&timeformat=unixtime';

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const israelTime = (d = new Date()) => clock.format(d);

// Sunrise equation, used until (or instead of) the numbers from the API.
export function sunTimes(now) {
  const rad = Math.PI / 180, J = now / DAY + 2440587.5, n = Math.round(J - 2451545 + LON / 360 - 0.0009);
  const js = n - LON / 360, M = (357.5291 + 0.98560028 * js) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad), lam = (M + C + 282.9372) % 360;
  const noon = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
  const dec = Math.asin(Math.sin(lam * rad) * Math.sin(23.44 * rad));
  const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec))) / rad;
  const ms = (j) => (j - 2440587.5) * DAY;
  return { rise: ms(noon - w / 360), set: ms(noon + w / 360) };
}

// alt: rough sun height in degrees. day: 0 at sunrise, 1 at sunset.
function sunAt(now, { rise, set }) {
  while (now < rise - (DAY - (set - rise))) { rise -= DAY; set -= DAY; }
  while (now > rise + DAY) { rise += DAY; set += DAY; }
  if (now >= rise && now <= set) { const f = (now - rise) / (set - rise); return { alt: 52 * Math.sin(Math.PI * f), day: f }; }
  const f = now > set ? (now - set) / (DAY - (set - rise)) : 1 - (rise - now) / (DAY - (set - rise));
  return { alt: -52 * Math.sin(Math.PI * clamp(f, 0, 1)), day: f < 0.5 ? 1 : 0 };
}

function describe(code) {
  if (code === 0) return { text: 'Clear', icon: 'clear' };
  if (code <= 2) return { text: code === 1 ? 'Mostly clear' : 'Partly cloudy', icon: 'partly' };
  if (code === 3) return { text: 'Cloudy', icon: 'cloud' };
  if (code === 45 || code === 48) return { text: 'Fog', icon: 'fog', fog: 1 };
  if (code >= 95) return { text: 'Thunderstorm', icon: 'storm', rain: 1, storm: 1 };
  if (code >= 71 && (code <= 77 || code >= 85)) return { text: 'Snow', icon: 'rain', rain: 0.4 };
  if (code >= 80) return { text: 'Showers', icon: 'rain', rain: [0.6, 0.8, 1][code - 80] ?? 0.8 };
  if (code >= 61) return { text: code <= 61 ? 'Light rain' : 'Rain', icon: 'rain', rain: { 61: 0.55, 63: 0.8, 65: 1 }[code] ?? 0.75 };
  return { text: 'Drizzle', icon: 'rain', rain: 0.4 };
}

const base = { alt: 40, day: 0.36, cloud: 0.18, overcast: 0, rain: 0, storm: 0, fog: 0, wind: 9 };
const FORCED = {
  1: { ...base, label: 'Sunny', icon: 'clear' },
  2: { ...base, alt: 4.5, day: 0.86, cloud: 0.24, label: 'Sunset', icon: 'sunset' },
  3: { ...base, alt: -40, day: 0, cloud: 0.08, wind: 5, label: 'Clear night', icon: 'moon' },
  4: { ...base, cloud: 1, overcast: 0.8, wind: 16, label: 'Cloudy', icon: 'cloud' },
  5: { ...base, cloud: 1, overcast: 1, rain: 0.85, wind: 20, label: 'Rain', icon: 'rain' },
  6: { ...base, alt: 24, cloud: 1, overcast: 1, rain: 1, storm: 1, wind: 38, label: 'Storm', icon: 'storm' },
};

export class Weather {
  constructor(onChange) {
    this.onChange = onChange; this.forced = 0; this.data = null; this.failed = false;
    this.load(); setInterval(() => this.load(), 600000);
  }
  async load() {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(URL, { signal: ctl.signal }); clearTimeout(timer);
      if (!r.ok) throw new Error(`weather ${r.status}`);
      const j = await r.json(), c = j.current;
      if (!Number.isFinite(c?.weather_code)) throw new Error('weather data incomplete');
      // Trust the API's sun times unless they disagree wildly with the sunrise equation.
      const calc = sunTimes(Date.now()), rise = j.daily?.sunrise?.[0] * 1000, set = j.daily?.sunset?.[0] * 1000;
      const sun = Math.abs(rise - calc.rise) < 36e5 && Math.abs(set - calc.set) < 36e5 ? { rise, set } : calc;
      this.data = {
        code: c.weather_code, cloud: clamp((c.cloud_cover ?? 0) / 100, 0, 1), wind: c.wind_speed_10m ?? 8, temp: c.temperature_2m,
        sun,
      };
      this.failed = false;
    } catch { this.data = null; this.failed = true; }
    this.onChange?.();
  }
  // What the sky should look like right now.
  target() {
    if (this.forced) return FORCED[this.forced];
    const now = Date.now(), d = this.data, sun = sunAt(now, d?.sun ?? sunTimes(now)), night = sun.alt < -2;
    if (!d) return { ...base, ...sun, icon: night ? 'moon' : 'clear', label: night ? 'Clear night' : 'Clear sky' };
    const w = describe(d.code), wet = w.rain || 0;
    const cloud = Math.max(d.cloud, wet ? 0.85 : 0, d.code === 3 ? 0.85 : 0);
    return {
      ...base, ...sun, cloud, overcast: Math.max(clamp((cloud - 0.6) / 0.4, 0, 1) * 0.8, wet ? 0.6 + wet * 0.4 : 0), rain: wet, storm: w.storm || 0, fog: w.fog || 0, wind: d.wind,
      label: w.text, temp: d.temp, icon: night && (w.icon === 'clear' || w.icon === 'partly') ? 'moon' : w.icon,
    };
  }
  force(n) { this.forced = n; this.onChange?.(); }
}
