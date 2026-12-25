import { PROTOCOLS, type GrowthProtocol } from './growos-data';

/** Per protocol: the calendar days on which a protocol day was finished, oldest first. */
export type ProtocolProgress = Record<string, string[]>;

export interface ActiveProtocol {
  id: string;
  /** The day to do now, or the one finished today. */
  day: number;
  totalDays: number;
  doneCount: number;
  doneToday: boolean;
  finished: boolean;
}

/** Finishing a day opens the next one on the next calendar day. A missed day never resets the plan. */
export function protocolState(id: string | null, progress: ProtocolProgress, today: string): ActiveProtocol | null {
  const p = id ? PROTOCOLS.find((x) => x.id === id) : undefined;
  if (!p) return null;
  const done = progress[p.id] ?? [];
  const doneCount = Math.min(done.length, p.days);
  const doneToday = done.includes(today);
  const finished = doneCount >= p.days;
  return { id: p.id, totalDays: p.days, doneCount, doneToday, finished, day: finished || doneToday ? Math.max(1, doneCount) : doneCount + 1 };
}

/** The protocol that fits each goal of the goal screen. */
export const GOAL_PROTOCOL: Record<string, string> = {
  focus: 'focus-forge',
  stress: 'stress-detox',
  productivity: 'anti-procrastination',
  confidence: 'confidence-catalyst',
  habits: 'morning-ritual',
  mindset: 'growth-mindset',
};

/** Free plan: the closest free protocol for a goal whose own protocol is in PRO. */
const FREE_ALTERNATIVE: Record<string, string> = {
  'confidence-catalyst': 'anti-procrastination',
  'morning-ritual': 'anti-procrastination',
  'growth-mindset': 'focus-forge',
};
export function startableProtocol(id: string, isPro: boolean): GrowthProtocol {
  const wanted = PROTOCOLS.find((p) => p.id === id) ?? PROTOCOLS[0];
  if (!wanted.isPremium || isPro) return wanted;
  return PROTOCOLS.find((p) => p.id === FREE_ALTERNATIVE[id]) ?? PROTOCOLS.find((p) => !p.isPremium)!;
}
export const guideUrl = (p: GrowthProtocol) => `https://${p.source}?utm_source=growos&utm_medium=app&utm_campaign=protocol`;
