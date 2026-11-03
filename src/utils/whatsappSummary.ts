import { ComparisonResult } from '@/types/golf';
import { getMatchPlayNineStatus, getMatchPlayProgress } from '@/utils/golfCalculations';

// Resumen de la liquidación contra un rival para mandarlo por WhatsApp.
// WhatsApp pone en negrita lo que va entre *asteriscos*.

export type SummaryOption = 'medal1' | 'medal2' | 'medalTotal' | 'match1' | 'match2' | 'matchTotal' | 'skins' | 'link';

export const SUMMARY_OPTIONS: { key: SummaryOption; label: string }[] = [
  { key: 'medal1', label: 'Medal primera vuelta' },
  { key: 'medal2', label: 'Medal segunda vuelta' },
  { key: 'medalTotal', label: 'Medal total' },
  { key: 'match1', label: 'Match primera vuelta' },
  { key: 'match2', label: 'Match segunda vuelta' },
  { key: 'matchTotal', label: 'Match total' },
  { key: 'skins', label: 'Skins' },
  { key: 'link', label: 'Link para ver el detalle' },
];

export const DEFAULT_SUMMARY_OPTIONS: SummaryOption[] = ['medal1', 'medal2', 'match1', 'match2', 'link'];

type Side = 'player1' | 'player2' | 'tie';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const formatDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

const win = (text: string) => `🥇 *${text}*`;

// "2UP" / "1DOWN" / "AS" (vistos desde el jugador 1) -> ventaja con signo.
const parseStatus = (status: string) => {
  const n = Number(status.match(/\d+/)?.[0] ?? 0);
  return status.includes('UP') ? n : status.includes('DOWN') ? -n : 0;
};

const sideOf = (lead: number): Side => (lead > 0 ? 'player1' : lead < 0 ? 'player2' : 'tie');

interface SummaryInput {
  courseName: string;
  date: Date;
  comparison: ComparisonResult;
  // Handicaps de esta partida (pueden diferir del handicap actual del jugador)
  handicaps: [number, number];
  options: SummaryOption[];
  // Link de solo lectura a la comparación; sin él se ignora la opción 'link'
  link?: string;
}

export function buildWhatsAppSummary({ courseName, date, comparison, handicaps, options, link }: SummaryInput): string {
  const { player1, player2, medalPlay, matchPlay, skins } = comparison;
  const name: Record<'player1' | 'player2', string> = { player1: player1.firstName, player2: player2.firstName };

  const medal = (label: string, s: { player1Score: number; player2Score: number; winner: Side }) => {
    const p1 = `${name.player1} ${s.player1Score}`;
    const p2 = `${name.player2} ${s.player2Score}`;
    if (s.winner === 'tie') return `• ${label}: ${p1} – ${p2} → empate`;
    return `• ${label}: ${s.winner === 'player1' ? `${win(p1)} – ${p2}` : `${p1} – ${win(p2)}`}`;
  };

  const matchNine = (label: string, status: string) => {
    const lead = parseStatus(status);
    const side = sideOf(lead);
    return `• ${label}: ${side === 'tie' ? 'empate' : win(`${name[side]} ${Math.abs(lead)} UP`)}`;
  };

  const matchTotal = () => {
    const { finalLead, decidedLabel } = getMatchPlayProgress(matchPlay.holeResults);
    const side = sideOf(finalLead);
    return `• Match total: ${side === 'tie' ? 'empate' : win(`${name[side]} gana ${decidedLabel}`)}`;
  };

  const skinsLine = () => {
    const won = { player1: 0, player2: 0 };
    skins.holeResults.forEach((h) => h.winner !== 'tie' && won[h.winner]++);
    const holes = `(${name.player1} ${won.player1}, ${name.player2} ${won.player2})`;
    if (skins.winner === 'tie') return `• Skins: empate ${holes}`;
    const diff = Math.abs(skins.player1Skins - skins.player2Skins);
    return `• Skins: ${win(`${name[skins.winner]} +${diff}`)} ${holes}`;
  };

  const lines: Record<Exclude<SummaryOption, 'link'>, () => string> = {
    medal1: () => medal('Medal 1ª vuelta', medalPlay.frontNine),
    medal2: () => medal('Medal 2ª vuelta', medalPlay.backNine),
    medalTotal: () => medal('Medal total', medalPlay.total),
    match1: () => matchNine('Match 1ª vuelta', matchPlay.frontNineStatus),
    match2: () => matchNine('Match 2ª vuelta', matchPlay.backNineStatus),
    matchTotal,
    skins: skinsLine,
  };

  const results = SUMMARY_OPTIONS.filter((o) => o.key !== 'link' && options.includes(o.key)).map((o) =>
    lines[o.key as Exclude<SummaryOption, 'link'>]()
  );
  const footer = link && options.includes('link') ? ['', `Ver el detalle: ${link}`] : [];

  return [
    `⛳ ${courseName} · ${formatDate(date)}`,
    `${name.player1} (HCP ${handicaps[0]}) vs ${name.player2} (HCP ${handicaps[1]}) · golpes netos`,
    '',
    ...results,
    ...footer,
  ].join('\n');
}

// Deja solo dígitos con indicativo. Sin indicativo (10 dígitos o menos, sin "+") se asume Colombia.
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return raw.trim().startsWith('+') || digits.length > 10 ? digits : `57${digits}`;
}

// Página de solo lectura con la comparación de dos jugadores de una partida guardada.
// Link corto: /c/<8 primeros de la partida>-<4 del jugador 1>-<4 del jugador 2>.
// Si otro jugador de la partida empieza igual, va el link largo para no confundirlos.
const SHORT_PLAYER = 4;

export function comparisonLink(
  origin: string,
  sessionId: string,
  player1Id: string,
  player2Id: string,
  sessionPlayerIds: string[]
): string {
  const short = (id: string) => id.slice(0, SHORT_PLAYER);
  const ambiguous = [player1Id, player2Id].some(
    (id) => sessionPlayerIds.filter((other) => short(other) === short(id)).length > 1
  );
  if (ambiguous) {
    return `${origin}/comparar?${new URLSearchParams({ partida: sessionId, j1: player1Id, j2: player2Id })}`;
  }
  return `${origin}/c/${sessionId.slice(0, 8)}-${short(player1Id)}-${short(player2Id)}`;
}

export function parseShortCode(code: string): { session: string; player1: string; player2: string } | null {
  const m = code.toLowerCase().match(/^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})$/);
  return m ? { session: m[1], player1: m[2], player2: m[3] } : null;
}

export const whatsAppUrl = (phone: string, text: string) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
