// Inicio rápido en La Sabana: lógica pura (sin Supabase ni React).
import { GameSession, GolfCourse, Player } from '@/types/golf';
import { normalize } from '@/utils/importMatching';

export const QUICK_COURSE_NAME = 'Club Campestre de la Sabana';
export const QUICK_ME = { firstName: 'Carlos', lastName: 'Gutiérrez' };

export const findQuickCourse = (courses: GolfCourse[]): GolfCourse | null =>
  courses.find((c) => normalize(c.name) === normalize(QUICK_COURSE_NAME)) ?? null;

export const findMe = (players: Player[]): Player | null =>
  players.find(
    (p) =>
      normalize(p.firstName) === normalize(QUICK_ME.firstName) &&
      normalize(p.lastName) === normalize(QUICK_ME.lastName)
  ) ?? null;

// YYYY-MM-DD con la fecha local (no toISOString, que daría UTC).
export const toLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Partida de ese día en ese campo donde ya juego yo. Las sesiones vienen por fecha desc.
export const findResumableSession = (
  sessions: GameSession[],
  courseId: string,
  date: Date,
  meId: string
): GameSession | null => {
  const day = toLocalDateString(date);
  return (
    sessions.find(
      (s) =>
        s.course.id === courseId &&
        toLocalDateString(s.date) === day &&
        s.players.some((p) => p.id === meId)
    ) ?? null
  );
};

// Rivales posibles: primero los que jugaron conmigo más recientemente.
export const sortRivalsByRecent = (
  players: Player[],
  sessions: GameSession[],
  meId: string,
  excludeIds: string[]
): Player[] => {
  const lastPlayed = new Map<string, number>();
  for (const s of sessions) {
    if (!s.players.some((p) => p.id === meId)) continue;
    const time = s.date.getTime();
    for (const p of s.players) {
      if ((lastPlayed.get(p.id) ?? -Infinity) < time) lastPlayed.set(p.id, time);
    }
  }

  const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;
  return players
    .filter((p) => p.id !== meId && !excludeIds.includes(p.id))
    .sort((a, b) => {
      const diff = (lastPlayed.get(b.id) ?? -Infinity) - (lastPlayed.get(a.id) ?? -Infinity);
      if (diff !== 0 && !Number.isNaN(diff)) return diff;
      return fullName(a).localeCompare(fullName(b), 'es');
    });
};
