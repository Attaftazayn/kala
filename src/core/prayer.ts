import type { CityPreset } from './types';

export const CITY_PRESETS: CityPreset[] = [
  { id: 'jakarta', name: 'Jakarta', country: 'ID', lat: -6.2088, lng: 106.8456, tzOffset: 7 },
  { id: 'bandung', name: 'Bandung', country: 'ID', lat: -6.9175, lng: 107.6191, tzOffset: 7 },
  { id: 'yogyakarta', name: 'Yogyakarta', country: 'ID', lat: -7.7956, lng: 110.3695, tzOffset: 7 },
  { id: 'surabaya', name: 'Surabaya', country: 'ID', lat: -7.2575, lng: 112.7521, tzOffset: 7 },
  { id: 'medan', name: 'Medan', country: 'ID', lat: 3.5952, lng: 98.6722, tzOffset: 7 },
  { id: 'makassar', name: 'Makassar', country: 'ID', lat: -5.1477, lng: 119.4327, tzOffset: 8 },
  { id: 'denpasar', name: 'Denpasar', country: 'ID', lat: -8.65, lng: 115.2167, tzOffset: 8 },
  { id: 'jayapura', name: 'Jayapura', country: 'ID', lat: -2.5337, lng: 140.7181, tzOffset: 9 },
  { id: 'singapore', name: 'Singapore', country: 'SG', lat: 1.3521, lng: 103.8198, tzOffset: 8 },
  { id: 'kl', name: 'Kuala Lumpur', country: 'MY', lat: 3.139, lng: 101.6869, tzOffset: 8 },
  { id: 'tokyo', name: 'Tokyo', country: 'JP', lat: 35.6762, lng: 139.6503, tzOffset: 9 },
  { id: 'london', name: 'London', country: 'GB', lat: 51.5072, lng: -0.1276, tzOffset: 0 },
];

export interface PrayerSchedule {
  name: 'Subuh' | 'Syuruq' | 'Dzuhur' | 'Ashar' | 'Maghrib' | 'Isya';
  minutes: number; // minutes from midnight local
  timeStr: string;
}

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function fixAngle(a: number): number {
  return a - 360 * Math.floor(a / 360);
}

function fixHour(h: number): number {
  return h - 24 * Math.floor(h / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.02 * Math.sin(2 * g * D2R));
  const e = 23.439 - 0.00000036 * D;
  const RA = Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D / 15;
  const eqTime = q / 15 - fixHour(RA);
  const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
  return { decl, eqTime };
}

function fmtMinutes(total: number): string {
  const wrapped = ((Math.round(total) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Computes daily prayer times locally using astronomical solar position.
 * Uses Kemenag RI depression angles: Fajr 20°, Isha 18°, Shafii Asr (shadow=1), +2 min ihtiyat.
 */
export function calculatePrayerTimes(date: Date, city: CityPreset): PrayerSchedule[] {
  const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - city.lng / 360;
  const { decl, eqTime } = sunPosition(jd + 0.5);
  const midday = fixHour(12 + city.tzOffset - city.lng / 15 - eqTime);

  const hourAngleForAlt = (altDeg: number): number => {
    const num = Math.sin(altDeg * D2R) - Math.sin(city.lat * D2R) * Math.sin(decl * D2R);
    const den = Math.cos(city.lat * D2R) * Math.cos(decl * D2R);
    const clamped = Math.max(-1, Math.min(1, num / den));
    return (Math.acos(clamped) * R2D) / 15;
  };

  const fajrHA = hourAngleForAlt(-20);
  const sunriseHA = hourAngleForAlt(-0.833);
  const asrAlt = Math.atan(1 / (1 + Math.tan(Math.abs(city.lat - decl) * D2R))) * R2D;
  const asrHA = hourAngleForAlt(asrAlt);
  const ishaHA = hourAngleForAlt(-18);

  const ihtiyat = 2; // minutes safety margin (Kemenag standard)
  const items: Array<{ name: PrayerSchedule['name']; min: number }> = [
    { name: 'Subuh', min: (midday - fajrHA) * 60 + ihtiyat },
    { name: 'Syuruq', min: (midday - sunriseHA) * 60 },
    { name: 'Dzuhur', min: midday * 60 + ihtiyat },
    { name: 'Ashar', min: (midday + asrHA) * 60 + ihtiyat },
    { name: 'Maghrib', min: (midday + sunriseHA) * 60 + ihtiyat },
    { name: 'Isya', min: (midday + ishaHA) * 60 + ihtiyat },
  ];

  return items.map((item) => ({
    name: item.name,
    minutes: Math.round(item.min),
    timeStr: fmtMinutes(item.min),
  }));
}

export function getNextPrayer(schedule: PrayerSchedule[], now: Date): {
  next: PrayerSchedule;
  countdown: string;
  minsLeft: number;
} {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const prayersOnly = schedule.filter((p) => p.name !== 'Syuruq');
  let next = prayersOnly.find((p) => p.minutes > nowMin);
  let minsLeft = 0;

  if (next) {
    minsLeft = next.minutes - nowMin;
  } else {
    next = prayersOnly[0];
    minsLeft = 1440 - nowMin + next.minutes;
  }

  const h = Math.floor(minsLeft / 60);
  const m = minsLeft % 60;
  return {
    next,
    minsLeft,
    countdown: h > 0 ? `${h}h ${m}m` : `${m}m`,
  };
}
