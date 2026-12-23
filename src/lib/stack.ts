import { EXTRA_ACTIONS, MORNING_STACK, type GrowthDimension, type MicroAction } from './growos-data';

export const MOODS = ['😫', '😔', '😐', '😊', '🔥'];
export const MOOD_LABELS = ['Very low', 'Low', 'Neutral', 'Good', 'Great'];

const GOAL_DIMENSION: Record<string, GrowthDimension> = {
  focus: 'focus', stress: 'wellness', productivity: 'productivity', confidence: 'confidence', habits: 'habits', mindset: 'mindset',
};
export const goalDimension = (goal: string): GrowthDimension | undefined => GOAL_DIMENSION[goal];

export interface CheckIn { energy: number; clarity: number; mood: string; timeAvailable: number; goal: string }
export const DEFAULT_CHECKIN: Omit<CheckIn, 'goal'> = { energy: 3, clarity: 3, mood: '😊', timeAvailable: 10 };

/** Picks the micro-actions that fit the time budget, weighted by the check-in and the chosen goal. */
export function buildStack({ energy, clarity, mood, timeAvailable, goal }: CheckIn): MicroAction[] {
  const pool = [...MORNING_STACK, ...EXTRA_ACTIONS];
  const moodIndex = MOODS.indexOf(mood);
  const target = goalDimension(goal);

  const score = ({ dimension: d }: MicroAction) => {
    let s = d === target ? 5 : 0;
    if (energy <= 2) s += d === 'wellness' ? 5 : d === 'mindset' ? 3 : d === 'productivity' ? -3 : d === 'focus' ? -2 : 0;
    if (energy >= 4) s += d === 'productivity' ? 4 : d === 'focus' ? 3 : 0;
    if (clarity <= 2) s += d === 'mindset' ? 4 : d === 'wellness' ? 3 : d === 'focus' ? -2 : 0;
    if (clarity >= 4) s += d === 'focus' ? 4 : d === 'productivity' ? 2 : 0;
    if (moodIndex >= 0 && moodIndex <= 1) s += d === 'confidence' ? 5 : d === 'wellness' ? 3 : 0;
    if (moodIndex >= 3) s += d === 'habits' ? 3 : d === 'productivity' ? 2 : 0;
    return s;
  };

  let left = timeAvailable * 60;
  const picked = new Set<string>();
  for (const a of [...pool].sort((a, b) => score(b) - score(a))) {
    if (a.durationSeconds <= left) { picked.add(a.id); left -= a.durationSeconds; }
  }
  // Run them in their natural order (settle, plan, act), not in score order.
  return pool.filter((a) => picked.has(a.id));
}

export const stackMinutes = (s: MicroAction[]) => Math.max(1, Math.round(s.reduce((n, a) => n + a.durationSeconds, 0) / 60));
