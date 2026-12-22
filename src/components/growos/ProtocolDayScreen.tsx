import { useState } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import { PROTOCOLS } from '@/lib/growos-data';
import { PROTOCOL_DAYS } from '@/lib/protocol-days';
import { guideUrl, protocolState } from '@/lib/protocols';
import { Check, ChevronLeft, Clock, ExternalLink, Lock, RotateCcw } from 'lucide-react';

export default function ProtocolDayScreen() {
  const {
    setScreen, isPro, activeProtocol, viewedProtocolId, protocolProgress, todayKey, journalEntries,
    startProtocol, restartProtocol, completeProtocolDay, addJournalEntry, mood,
  } = useGrowOS();
  const id = viewedProtocolId ?? activeProtocol?.id ?? PROTOCOLS[0].id;
  const p = PROTOCOLS.find((x) => x.id === id)!;
  const days = PROTOCOL_DAYS[id];
  const st = protocolState(id, protocolProgress, todayKey)!;
  const isActive = activeProtocol?.id === id;
  const locked = p.isPremium && !isPro;
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<number | null>(null);

  const shown = open ?? st.day;
  const day = days[shown - 1];
  const isToday = shown === st.day && !st.finished;
  const promptFor = (n: number) => `${p.title}, day ${n}: ${days[n - 1].question}`;
  const savedNote = journalEntries.find((e) => e.prompt === promptFor(shown));

  const finish = () => {
    if (note.trim()) {
      addJournalEntry({ text: note.trim(), prompt: promptFor(shown), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mood });
    }
    completeProtocolDay();
    setNote('');
  };

  return (
    <div className="min-h-screen pb-28 px-5 pt-6 max-w-md mx-auto">
      <div className="flex items-center gap-3 mb-5">
        <button onClick={() => setScreen('protocols')} aria-label="Back to protocols" className="p-3 rounded-lg bg-secondary text-foreground/70">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-heading font-bold text-foreground">{p.emoji} {p.title}</h1>
          <p className="text-sm text-foreground/70">{st.doneCount} of {p.days} days done</p>
        </div>
      </div>

      {st.finished && (
        <section role="status" className="glass-card p-5 mb-4 border-primary/40 text-center">
          <p className="text-3xl mb-1" aria-hidden>🎉</p>
          <h2 className="text-lg font-heading font-bold text-foreground mb-1">You finished all {p.days} days</h2>
          <p className="text-sm text-foreground/70 mb-4">Your notes are in the journal. Pick the next protocol, or run this one again.</p>
          <button onClick={() => setScreen('protocols')} className="w-full min-h-[48px] rounded-xl gradient-primary text-primary-foreground font-semibold mb-2">Choose the next protocol</button>
          <button onClick={() => { restartProtocol(id); setOpen(null); }} className="w-full min-h-[48px] rounded-xl bg-secondary text-foreground font-medium flex items-center justify-center gap-2">
            <RotateCcw className="w-4 h-4" aria-hidden /> Start again from day 1
          </button>
        </section>
      )}

      <section aria-labelledby="task-h" className="glass-card p-5 mb-4">
        <p className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-primary mb-2">
          <span>Day {shown}{isToday && isActive ? (st.doneToday ? ' • done today' : ' • today') : ''}</span>
          <span className="flex items-center gap-1 text-foreground/70 normal-case tracking-normal"><Clock className="w-3.5 h-3.5" aria-hidden />{day.minutes} min</span>
        </p>
        <h2 id="task-h" className="text-xl font-heading font-bold text-foreground mb-2">{day.title}</h2>
        <p className="text-[15px] leading-relaxed text-foreground/85">{day.task}</p>

        {locked ? (
          <div className="mt-5 pt-4 border-t border-border/60">
            <p className="text-sm text-foreground/80 mb-3">This is day 1, free to read. The other {p.days - 1} days are part of PRO, together with every other protocol.</p>
            <button onClick={() => setScreen('upgrade')} className="w-full min-h-[48px] rounded-xl gradient-accent text-accent-foreground font-heading font-bold">See GrowOS PRO • $7.99 once</button>
          </div>
        ) : !isActive ? (
          <button onClick={() => { startProtocol(id); setOpen(null); }} className="mt-5 w-full min-h-[48px] rounded-xl gradient-primary text-primary-foreground font-heading font-semibold">
            {st.doneCount > 0 && !st.finished ? `Continue from day ${st.day}` : 'Start this protocol'}
          </button>
        ) : isToday && !st.doneToday ? (
          <div className="mt-5">
            <label htmlFor="day-note" className="block text-sm font-semibold text-foreground mb-2">{day.question}</label>
            <textarea id="day-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Optional. Saved to your journal on this device."
              className="w-full rounded-xl bg-secondary p-3 text-sm text-foreground placeholder:text-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary" />
            <button onClick={finish} className="mt-3 w-full min-h-[48px] rounded-xl gradient-primary text-primary-foreground font-heading font-semibold flex items-center justify-center gap-2">
              <Check className="w-5 h-5" aria-hidden /> Mark day {st.day} as done
            </button>
          </div>
        ) : (
          <div className="mt-4 text-sm text-foreground/80">
            {savedNote && <p className="rounded-xl bg-secondary p-3 mb-3"><span className="block text-xs text-foreground/70 mb-1">{day.question}</span>{savedNote.text}</p>}
            {isToday && st.doneToday && <p role="status" className="font-semibold text-primary">Done for today. Day {st.day + 1} opens tomorrow.</p>}
          </div>
        )}
      </section>

      <section aria-labelledby="plan-h" className="glass-card p-4 mb-4">
        <h2 id="plan-h" className="text-sm font-heading font-bold text-foreground mb-2">The full plan</h2>
        <ol className="divide-y divide-border/40">
          {days.map((d, i) => {
            const n = i + 1;
            const done = n <= st.doneCount;
            const reachable = !locked && (done || (n === st.day && !st.finished));
            const row = (
              <>
                <span className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold ${done ? 'bg-primary text-primary-foreground' : n === shown ? 'bg-primary/20 text-primary' : 'bg-secondary text-foreground/70'}`}>
                  {done ? <Check className="w-3.5 h-3.5" aria-label="Done" /> : n}
                </span>
                <span className="flex-1 text-sm text-foreground/85">{d.title}</span>
                {locked && n > 1 ? <Lock className="w-3.5 h-3.5 text-accent" aria-label="PRO" /> : <span className="text-xs text-foreground/70">{d.minutes} min</span>}
              </>
            );
            return (
              <li key={n}>
                {reachable
                  ? <button onClick={() => { setOpen(n); window.scrollTo({ top: 0 }); }} aria-current={n === shown ? 'step' : undefined} className="w-full min-h-[44px] py-2 flex items-center gap-3 text-left">{row}</button>
                  : <div className="min-h-[44px] py-2 flex items-center gap-3">{row}</div>}
              </li>
            );
          })}
        </ol>
      </section>

      <a href={guideUrl(p)} target="_blank" rel="noopener" className="glass-card p-4 flex items-center justify-between text-sm text-foreground">
        <span><span className="block font-semibold">Read the guide</span><span className="block text-xs text-foreground/70">Background reading on gearuptogrow.com</span></span>
        <ExternalLink className="w-4 h-4 text-foreground/60" aria-hidden />
      </a>
    </div>
  );
}
