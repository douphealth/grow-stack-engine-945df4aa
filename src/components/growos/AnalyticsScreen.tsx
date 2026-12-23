import { useMemo } from 'react';
import { PROTOCOL_DAY_POINTS, useGrowOS } from '@/lib/growos-context';
import { PROTOCOLS, type GrowthDimension } from '@/lib/growos-data';
import { shiftDay } from '@/lib/dates';
import { ChevronLeft, Flame } from 'lucide-react';

const DIMENSIONS: GrowthDimension[] = ['mindset', 'focus', 'productivity', 'wellness', 'confidence', 'habits'];

/** Only recorded data is shown here. Nothing is estimated or filled in. */
export default function AnalyticsScreen() {
  const { setScreen, growthScore, streak, dailyLogs, protocolProgress, todayKey } = useGrowOS();

  const v = useMemo(() => {
    const logs = dailyLogs.filter((l) => l.completed);
    const last = (n: number) => new Set(Array.from({ length: n }, (_, i) => shiftDay(-i)));
    const week = last(7);
    const protocolDates = Object.values(protocolProgress).flat();
    const byDate = new Map(logs.map((l) => [l.date, l]));
    const practice = DIMENSIONS.map((d) => ({ d, n: logs.reduce((s, l) => s + (l.dims?.[d] ?? 0), 0) })).sort((a, b) => b.n - a.n);
    return {
      stacks: logs.length,
      protocolDays: protocolDates.length,
      weekPoints: logs.filter((l) => week.has(l.date)).reduce((s, l) => s + l.scoreGained, 0) + protocolDates.filter((d) => week.has(d)).length * PROTOCOL_DAY_POINTS,
      practice, maxPractice: Math.max(1, ...practice.map((x) => x.n)),
      checkins: Array.from({ length: 14 }, (_, i) => { const key = shiftDay(i - 13); return { key, log: byDate.get(key) }; }),
      calendar: Array.from({ length: 28 }, (_, i) => { const key = shiftDay(i - 27); return { key, stack: byDate.has(key), protocol: protocolDates.includes(key) }; }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyLogs, protocolProgress, todayKey]);

  const firstWeekday = new Date(`${v.calendar[0].key}T12:00:00`).getDay();

  return (
    <div className="min-h-screen pb-28 px-5 pt-6 max-w-md mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setScreen('home')} aria-label="Back to home" className="p-3 rounded-lg bg-secondary text-foreground/70"><ChevronLeft className="w-5 h-5" /></button>
        <h1 className="text-xl font-heading font-bold text-foreground">Growth Analytics</h1>
      </div>

      <section className="glass-card p-5 mb-4">
        <div className="flex items-end justify-between mb-4">
          <div>
            <p className="text-sm text-foreground/70">Growth score</p>
            <p className="text-4xl font-heading font-bold text-foreground">{growthScore}</p>
          </div>
          <p className="text-sm font-semibold text-primary">+{v.weekPoints} in 7 days</p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[['Day streak', streak], ['Stacks done', v.stacks], ['Protocol days', v.protocolDays]].map(([k, n]) => (
            <div key={k} className="bg-secondary/60 rounded-xl p-3 flex flex-col-reverse">
              <dt className="text-[11px] text-foreground/70">{k}</dt><dd className="text-lg font-heading font-bold text-foreground">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="days-h" className="glass-card p-5 mb-4">
        <h2 id="days-h" className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3"><Flame className="w-4 h-4 text-accent" aria-hidden />Last 28 days</h2>
        <div className="grid grid-cols-7 gap-1.5">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} aria-hidden className="text-[11px] text-foreground/70 text-center">{d}</span>)}
          {Array.from({ length: firstWeekday }).map((_, i) => <span key={`e${i}`} />)}
          {v.calendar.map((c) => (
            <span key={c.key} title={`${c.key}: ${c.stack ? 'stack' : ''}${c.stack && c.protocol ? ' + ' : ''}${c.protocol ? 'protocol' : ''}` + (c.stack || c.protocol ? '' : 'no activity')}
              className={`aspect-square rounded-lg flex items-center justify-center text-[11px] font-medium ${c.stack && c.protocol ? 'bg-primary text-primary-foreground' : c.stack || c.protocol ? 'bg-primary/25 text-foreground' : 'bg-secondary/60 text-foreground/70'}`}>
              {Number(c.key.slice(8))}
            </span>
          ))}
        </div>
        <p className="text-xs text-foreground/70 mt-3">Light: a stack or a protocol day. Solid: both.</p>
      </section>

      <section aria-labelledby="practice-h" className="glass-card p-5 mb-4">
        <h2 id="practice-h" className="text-sm font-semibold text-foreground mb-3">What you practised</h2>
        {v.practice[0].n === 0 ? <p className="text-sm text-foreground/70">Finish a stack to see which areas you train most.</p> : (
          <ul className="space-y-2">
            {v.practice.map(({ d, n }) => (
              <li key={d} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2 text-sm text-foreground/85">
                <span className="capitalize">{d}</span>
                <span className="h-2 rounded-full bg-secondary overflow-hidden"><span className="block h-full rounded-full gradient-primary" style={{ width: `${(n / v.maxPractice) * 100}%` }} /></span>
                <span className="text-right tabular-nums">{n}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="checkin-h" className="glass-card p-5 mb-4">
        <h2 id="checkin-h" className="text-sm font-semibold text-foreground mb-3">Energy and clarity, last 14 days</h2>
        {v.checkins.every((c) => !c.log) ? <p className="text-sm text-foreground/70">Finish a stack to start this chart.</p> : (
          <>
            <div className="flex items-end gap-1 h-24" role="img"
              aria-label={v.checkins.filter((c) => c.log).map((c) => `${c.key}: energy ${c.log!.energy ?? '-'} of 5, clarity ${c.log!.clarity ?? '-'} of 5`).join('; ')}>
              {v.checkins.map((c) => (
                <span key={c.key} className="flex-1 h-full flex items-end gap-px border-b border-border">
                  <span className="flex-1 bg-primary rounded-t-sm" style={{ height: `${((c.log?.energy ?? 0) / 5) * 100}%` }} />
                  <span className="flex-1 bg-accent rounded-t-sm" style={{ height: `${((c.log?.clarity ?? 0) / 5) * 100}%` }} />
                </span>
              ))}
            </div>
            <p className="flex gap-4 text-xs text-foreground/70 mt-3">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-primary" />Energy</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-accent" />Clarity</span>
            </p>
          </>
        )}
      </section>

      {v.protocolDays > 0 && (
        <section aria-labelledby="prot-h" className="glass-card p-5">
          <h2 id="prot-h" className="text-sm font-semibold text-foreground mb-3">Protocols</h2>
          <ul className="space-y-2 text-sm text-foreground/85">
            {PROTOCOLS.filter((p) => protocolProgress[p.id]?.length).map((p) => (
              <li key={p.id} className="flex justify-between"><span>{p.emoji} {p.title}</span><span className="tabular-nums">{Math.min(p.days, protocolProgress[p.id].length)}/{p.days}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
