// Personal choices that follow the owner to every device. Every extra is off by default.
export type Settings = {
  timezone: string;
  // Days between backup reminders. 0 is off.
  backupDays: number;
  // Shown only while the app is open, "HH:mm" in the study time zone.
  studyAt?: string;
  games: boolean;
  drafts: boolean;
};
export const defaults = (timezone: string): Settings => ({
  timezone,
  backupDays: 0,
  games: false,
  drafts: false,
});
export function validTimezone(zone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone.length <= 60;
  } catch {
    return false;
  }
}

// Only for fun. Kept apart from everything that says how well something is known.
export type Game = { plays: number; xp: number };
export const gameXp = (pairs: number, misses: number) =>
  Math.max(pairs, pairs * 5 - misses * 2);

export type BackupMark = { at: string; counts: Record<string, number>; digest: string };
// One reminder however many periods were missed.
export function backupDue(
  settings: Settings,
  last: string | undefined,
  skippedOn: string | undefined,
  today: string,
  dayOf: (at: string) => string,
) {
  if (!settings.backupDays) return false;
  const since = [last && dayOf(last), skippedOn].filter(Boolean).sort().at(-1);
  if (!since) return true;
  const days =
    (Date.parse(today + "T00:00:00Z") - Date.parse(since + "T00:00:00Z")) /
    86_400_000;
  return days >= settings.backupDays;
}
