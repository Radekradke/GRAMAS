export const hydrationDefaults = { waterMl: 250, hydrationStart: '08:00', hydrationEnd: '22:00' };

export const hydrationPeriods = [
  { label: 'Madrugada', start: 0, end: 360 },
  { label: 'Manhã', start: 360, end: 720 },
  { label: 'Tarde', start: 720, end: 1080 },
  { label: 'Noite', start: 1080, end: 1440 },
];

export function clockMinute(date) {
  return date.getHours() * 60 + date.getMinutes();
}

export function timeToMinute(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function displayMinute(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  const remainder = String(minutes % 60).padStart(2, '0');
  return `${hours}:${remainder}`;
}

export function updateHydration(day, count, sizeMl, minute) {
  const water = Math.max(0, count);
  const previous = day.water || 0;
  const records = [...(day.waterEvents || [])];
  let difference = water - previous;
  if (difference > 0) records.push({ cups: difference, sizeMl, minute });
  while (difference < 0 && records.length) {
    const last = records.pop();
    if (last.cups > -difference) records.push({ ...last, cups: last.cups + difference });
    difference += last.cups;
  }
  return { ...day, water, waterEvents: records };
}

export function hydrationTotals(day) {
  const periods = hydrationPeriods.map((period) => ({ ...period, ml: 0 }));
  const records = day.waterEvents || [];
  const recordedCups = records.reduce((sum, record) => sum + record.cups, 0);
  const legacyCups = Math.max(0, (day.water || 0) - recordedCups);
  let untrackedMl = legacyCups * hydrationDefaults.waterMl;
  let latestMinute = null;
  for (const { cups, sizeMl, minute } of records) {
    const period = periods.find((entry) => minute != null && minute >= entry.start && minute < entry.end);
    if (period) {
      period.ml += cups * sizeMl;
      latestMinute = minute;
    } else {
      untrackedMl += cups * sizeMl;
    }
  }
  return { periods, legacyCups, untrackedMl, latestMinute, ml: periods.reduce((sum, period) => sum + period.ml, untrackedMl) };
}

export function hydrationPace(currentMinute, start, end, targetMl) {
  const from = timeToMinute(start);
  const to = timeToMinute(end);
  if (from === null || to === null || to <= from) return null;
  return Math.round(targetMl * Math.max(0, Math.min(1, (currentMinute - from) / (to - from))));
}
