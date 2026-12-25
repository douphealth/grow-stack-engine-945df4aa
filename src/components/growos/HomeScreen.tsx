import { lazy, Suspense, useState } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import { PROTOCOLS, AFFIRMATIONS, EVENING_STACK } from '@/lib/growos-data';
import { PROTOCOL_DAYS } from '@/lib/protocol-days';
import { stackMinutes } from '@/lib/stack';
import { GOAL_PROTOCOL } from '@/lib/protocols';
import { Check, ChevronRight, Crown, Flame, Mail, Moon, PenLine, Play, SlidersHorizontal, TrendingUp, Trophy, Wind } from 'lucide-react';

const StateCheckIn = lazy(() => import('./StateCheckIn'));
const QuickBreathingReset = lazy(() => import('./QuickBreathingReset'));

export default function HomeScreen() {
  const {
    userName, archetype, growthScore, streak, completedToday, currentStack, setScreen, activeProtocol,
    hasCheckedIn, isPro, eveningDone, subscribedToAcademy, openProtocol, todayKey, primaryGoal,
  } = useGrowOS();
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showBreathing, setShowBreathing] = useState(false);

  const protocol = activeProtocol && PROTOCOLS.find((p) => p.id === activeProtocol.id);
  const task = activeProtocol && PROTOCOL_DAYS[activeProtocol.id]?.[activeProtocol.day - 1];
  const goalProtocol = PROTOCOLS.find((p) => p.id === GOAL_PROTOCOL[primaryGoal]);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  // One affirmation per calendar day.
  const affirmation = AFFIRMATIONS[Number(todayKey.replace(/-/g, '')) % AFFIRMATIONS.length];
  const showEvening = isPro && hour >= 18;

  return (
    <div className="min-h-screen pb-28 px-5 pt-6 max-w-md mx-auto">
      <header className="flex items-center justify-between gap-3 mb-5">
        <div className="min-w-0">
          <p className="text-sm text-foreground/70">{greeting}</p>
          <h1 className="text-2xl font-heading font-bold text-foreground truncate">{userName} {archetype?.emoji}</h1>
        </div>
        <button onClick={() => setScreen('analytics')} className="shrink-0 min-h-[44px] flex items-center gap-3 rounded-xl bg-secondary px-3 text-sm font-bold">
          <span className="flex items-center gap-1 text-accent"><Flame className="w-4 h-4" aria-hidden />{streak}<span className="sr-only"> day streak,</span></span>
          <span className="flex items-center gap-1 text-primary"><TrendingUp className="w-4 h-4" aria-hidden />{growthScore}<span className="sr-only"> growth score. Open analytics</span></span>
        </button>
      </header>

      {/* 1. Today's stack */}
      {showCheckIn ? (
        <div className="mb-4"><Suspense fallback={<div className="glass-card h-96" />}><StateCheckIn onComplete={() => setShowCheckIn(false)} /></Suspense></div>
      ) : (
        <section aria-labelledby="stack-h" className="glass-card p-5 mb-4 border-primary/30">
          <h2 id="stack-h" className="text-xs text-primary font-semibold uppercase tracking-wider mb-1">Today’s Growth Stack</h2>
          <p className="text-xl font-heading font-bold text-foreground mb-3">
            {currentStack.length} micro-action{currentStack.length === 1 ? '' : 's'} • {stackMinutes(currentStack)} min
          </p>
          <ul className="flex flex-wrap gap-1.5 mb-4">
            {currentStack.map((a) => (
              <li key={a.id} className="text-xs text-foreground/80 bg-secondary rounded-full px-2.5 py-1">{a.emoji} {a.title}</li>
            ))}
          </ul>
          {completedToday ? (
            <p className="flex items-center gap-2 py-3 px-4 rounded-xl bg-primary/10 font-semibold text-primary">
              <Trophy className="w-5 h-5" aria-hidden /> Stack completed today
            </p>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => setShowCheckIn(true)}
                className="min-h-[48px] px-4 rounded-xl bg-secondary text-foreground font-medium text-sm flex items-center gap-2 hover:bg-secondary/80">
                <SlidersHorizontal className="w-4 h-4" aria-hidden /> {hasCheckedIn ? 'Adjust' : 'Customize'}
              </button>
              <button onClick={() => setScreen('stack-execution')}
                className="flex-1 min-h-[48px] rounded-xl gradient-primary text-primary-foreground font-heading font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform">
                <Play className="w-5 h-5" aria-hidden /> Start Stack
              </button>
            </div>
          )}
        </section>
      )}

      {/* 2. Today's protocol task */}
      {protocol && activeProtocol && task ? (
        <section aria-labelledby="protocol-h" className="glass-card p-5 mb-4">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 id="protocol-h" className="text-xs text-foreground/70 font-semibold uppercase tracking-wider">{protocol.emoji} {protocol.title}</h2>
            <span className="text-xs text-foreground/70 shrink-0">Day {activeProtocol.day}/{activeProtocol.totalDays}</span>
          </div>
          <p className="text-lg font-heading font-bold text-foreground">{activeProtocol.finished ? 'Protocol finished' : task.title}</p>
          <div className="my-3 h-1.5 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-label="Protocol progress"
            aria-valuemin={0} aria-valuemax={activeProtocol.totalDays} aria-valuenow={activeProtocol.doneCount}>
            <div className="h-full gradient-primary rounded-full" style={{ width: `${(activeProtocol.doneCount / activeProtocol.totalDays) * 100}%` }} />
          </div>
          <button onClick={() => (activeProtocol.finished ? setScreen('protocols') : openProtocol(protocol.id))}
            className={`w-full min-h-[48px] rounded-xl font-semibold flex items-center justify-center gap-2 ${activeProtocol.doneToday || activeProtocol.finished ? 'bg-secondary text-foreground' : 'bg-primary/15 text-primary'}`}>
            {activeProtocol.finished ? 'Choose the next protocol'
              : activeProtocol.doneToday ? <><Check className="w-4 h-4" aria-hidden /> Done. Next day opens tomorrow</>
              : <>Open today’s task • {task.minutes} min <ChevronRight className="w-4 h-4" aria-hidden /></>}
          </button>
        </section>
      ) : (
        <button onClick={() => setScreen('protocols')} className="w-full glass-card p-5 mb-4 flex items-center justify-between text-left">
          <span>
            <span className="block font-semibold text-foreground">Choose a protocol</span>
            <span className="block text-sm text-foreground/70">One short task a day, for 7 to 30 days</span>
          </span>
          <ChevronRight className="w-5 h-5 text-foreground/60" aria-hidden />
        </button>
      )}

      {/* 3. PRO evening stack */}
      {showEvening && (
        <button onClick={() => setScreen('evening-stack')} disabled={eveningDone}
          className="w-full glass-card p-4 mb-4 flex items-center gap-3 text-left border-accent/30">
          <Moon className="w-5 h-5 text-accent shrink-0" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-semibold text-foreground">Evening wind-down</span>
            <span className="block text-xs text-foreground/70">{eveningDone ? 'Done for tonight' : `${EVENING_STACK.length} actions • ${stackMinutes(EVENING_STACK)} min`}</span>
          </span>
          {eveningDone ? <Check className="w-4 h-4 text-primary" aria-hidden /> : <Play className="w-4 h-4 text-accent" aria-hidden />}
        </button>
      )}

      {/* The goal screen promised the first day of the chosen protocol for free: this is the way to it. */}
      {!isPro && !completedToday && goalProtocol?.isPremium && (
        <button onClick={() => openProtocol(goalProtocol.id)} className="w-full glass-card p-4 mb-4 flex items-center gap-3 text-left border-accent/30">
          <Crown className="w-5 h-5 text-accent shrink-0" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-semibold text-foreground">{goalProtocol.title} fits your goal</span>
            <span className="block text-xs text-foreground/70">It is part of PRO. Read day 1 and the full plan for free.</span>
          </span>
          <ChevronRight className="w-4 h-4 text-foreground/60" aria-hidden />
        </button>
      )}

      {/* PRO offer: only after the free plan has delivered (today's stack is done), never before. */}
      {!isPro && completedToday && (
        <button onClick={() => setScreen('upgrade')} className="w-full glass-card p-4 mb-4 flex items-center gap-3 text-left border-accent/30">
          <Crown className="w-5 h-5 text-accent shrink-0" aria-hidden />
          <span className="flex-1">
            <span className="block text-sm font-semibold text-foreground">Today’s stack is done. Want more?</span>
            <span className="block text-xs text-foreground/70">
              PRO adds {PROTOCOLS.filter((p) => p.isPremium).length} more protocols and an evening wind-down stack. $7.99 once.
            </span>
          </span>
          <ChevronRight className="w-4 h-4 text-foreground/60" aria-hidden />
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 mb-4">
        <button onClick={() => setShowBreathing(true)} className="glass-card p-4 text-left hover:bg-secondary/50">
          <Wind className="w-5 h-5 text-primary mb-2" aria-hidden />
          <span className="block font-semibold text-foreground text-sm">Box breathing</span>
          <span className="block text-xs text-foreground/70">A one-minute pause</span>
        </button>
        <button onClick={() => setScreen('journal')} className="glass-card p-4 text-left hover:bg-secondary/50">
          <PenLine className="w-5 h-5 text-primary mb-2" aria-hidden />
          <span className="block font-semibold text-foreground text-sm">Quick journal</span>
          <span className="block text-xs text-foreground/70">Write one thought</span>
        </button>
      </div>

      <button onClick={() => setScreen('email-academy')} className="w-full glass-card p-4 mb-4 flex items-center gap-3 text-left hover:bg-secondary/50">
        <Mail className="w-5 h-5 text-primary shrink-0" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold text-foreground text-sm">7-Day Growth Academy</span>
          <span className="block text-xs text-foreground/70">{subscribedToAcademy ? 'Read today’s lesson' : 'Free course, one lesson a day by e-mail'}</span>
        </span>
        <ChevronRight className="w-4 h-4 text-foreground/60" aria-hidden />
      </button>

      <p className="text-sm text-foreground/70 italic text-center px-4">“{affirmation}”</p>

      {showBreathing && <Suspense fallback={null}><QuickBreathingReset onClose={() => setShowBreathing(false)} /></Suspense>}
    </div>
  );
}
