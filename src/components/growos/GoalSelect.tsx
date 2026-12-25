import { useGrowOS } from '@/lib/growos-context';
import { track } from '@/lib/license';
import { PROTOCOLS } from '@/lib/growos-data';
import { GOAL_PROTOCOL, startableProtocol } from '@/lib/protocols';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const GOALS = [
  { id: 'focus', emoji: '🎯', label: 'Sharpen My Focus', desc: 'Deep work & concentration' },
  { id: 'stress', emoji: '🧘', label: 'Reduce Stress', desc: 'Calm mind & inner peace' },
  { id: 'productivity', emoji: '⚡', label: 'Boost Productivity', desc: 'Get more done, better' },
  { id: 'confidence', emoji: '💪', label: 'Build Confidence', desc: 'Self-belief & courage' },
  { id: 'habits', emoji: '🏗️', label: 'Build Better Habits', desc: 'Consistency & discipline' },
  { id: 'mindset', emoji: '🧠', label: 'Growth Mindset', desc: 'Rewire my thinking' },
];

export default function GoalSelect() {
  const { setPrimaryGoal, setScreen, startProtocol, setGrowthScore, isPro } = useGrowOS();
  const [selected, setSelected] = useState('');
  const chosen = GOALS.find(g => g.id === selected);
  const wanted = chosen && PROTOCOLS.find(p => p.id === GOAL_PROTOCOL[chosen.id]);
  const start = chosen && startableProtocol(GOAL_PROTOCOL[chosen.id], isPro);

  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (selected) go.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  const handleContinue = () => {
    if (!start) return;
    setPrimaryGoal(selected);
    track('plan_generated', { oncePerDevice: true });
    setGrowthScore(100);
    startProtocol(start.id);
    setScreen('home');
  };

  return (
    <div className="min-h-screen flex flex-col px-6 py-10 max-w-md mx-auto">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground mb-2">
          What's your #1 growth goal?
        </h1>
        <p className="text-muted-foreground mb-8">
          We'll personalize your Growth Stacks around this.
        </p>
      </div>

      <div className="space-y-3 flex-1">
        {GOALS.map((goal, i) => {
          const protocol = PROTOCOLS.find(p => p.id === GOAL_PROTOCOL[goal.id]);
          const isLocked = protocol?.isPremium && !isPro;
          return (
            <button
              key={goal.id}
              onClick={() => setSelected(goal.id)}
              aria-pressed={selected === goal.id}
              className={`w-full p-4 rounded-xl text-left flex items-center gap-4 transition-all active:scale-[0.98] ${
                selected === goal.id
                  ? 'bg-primary/15 border-2 border-primary glow-primary'
                  : 'glass-card hover:bg-secondary/80'
              }`}
            >
              <span className="text-3xl">{goal.emoji}</span>
              <div className="flex-1">
                <p className="font-semibold text-foreground">{goal.label}</p>
                <p className="text-sm text-muted-foreground">{goal.desc}</p>
              </div>
              {isLocked && (
                <span className="text-[10px] font-bold text-accent bg-accent/10 px-2 py-0.5 rounded">PRO</span>
              )}
            </button>
          );
        })}
      </div>

      {start && wanted && (
        <p role="status" className="mt-5 text-sm text-foreground/80">
          {start.id === wanted.id
            ? <>You start with <strong>{start.title}</strong>: one short task a day for {start.days} days.</>
            : <>The free plan starts you with <strong>{start.title}</strong> ({start.days} days), the closest free match. {wanted.title} is in PRO, and you can read its first day for free.</>}
        </p>
      )}

      <button
        ref={go}
        disabled={!selected}
        onClick={handleContinue}
        className="w-full py-4 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold text-lg flex items-center justify-center gap-2 glow-primary hover:opacity-90 transition-all active:scale-[0.98] mt-6 scroll-mb-4 disabled:opacity-30 disabled:cursor-not-allowed"
      >
        Let's Go
        <ArrowRight className="w-5 h-5" />
      </button>
    </div>
  );
}
