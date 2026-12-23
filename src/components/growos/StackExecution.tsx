import { haptic } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import { EVENING_STACK, getDimensionColor, getDimensionBg, type MicroAction } from '@/lib/growos-data';
import { X, ChevronRight, Check, Pause, Play, RotateCcw, Share2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { generateStreakCard, shareToNative } from '@/lib/share-cards';

export default function StackExecution({ evening = false }: { evening?: boolean }) {
  const {
    currentStack: dayStack, setScreen, growthScore, streak, userName, logDailyCompletion, completedToday, completeEvening, eveningDone,
  } = useGrowOS();
  // Keep the stack this session started with, even if the day changes while it runs.
  const [currentStack] = useState<MicroAction[]>(() => (evening ? EVENING_STACK : dayStack));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(currentStack[0]?.durationSeconds || 60);
  const [isRunning, setIsRunning] = useState(false);
  const [done, setDone] = useState<MicroAction[]>([]);
  const [result, setResult] = useState<{ done: number; points: number } | null>(null);
  const endsAt = useRef(0);

  const action = currentStack[currentIndex];
  const progress = (currentIndex / currentStack.length) * 100;

  // The clock is the source of truth, so the timer stays right when the browser slows the tab down.
  useEffect(() => {
    if (!isRunning) return;
    endsAt.current = Date.now() + timeLeft * 1000;
    const timer = setInterval(() => setTimeLeft(Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000))), 250);
    return () => clearInterval(timer);
    // timeLeft is only the starting point here; restart when the action or the running state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, currentIndex]);

  useEffect(() => {
    if (timeLeft <= 0 && isRunning) goNext(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, isRunning]);

  // Keep the screen on while a timer runs (phones), where the browser supports it.
  useEffect(() => {
    if (!isRunning || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    navigator.wakeLock.request('screen').then((l) => { if (stopped) void l.release(); else lock = l; }).catch(() => undefined);
    return () => { stopped = true; void lock?.release().catch(() => undefined); };
  }, [isRunning]);

  const resetTimer = () => {
    setTimeLeft(action.durationSeconds);
    endsAt.current = Date.now() + action.durationSeconds * 1000;
    haptic(50);
  };

  const goNext = (finishedAction: boolean) => {
    const nowDone = finishedAction ? [...done, action] : done;
    setDone(nowDone);
    haptic(finishedAction ? 100 : 30);
    if (currentIndex < currentStack.length - 1) {
      const next = currentStack[currentIndex + 1].durationSeconds;
      setCurrentIndex(currentIndex + 1);
      setTimeLeft(next);
      endsAt.current = Date.now() + next * 1000;
      return;
    }
    setIsRunning(false);
    // Skipped actions earn nothing; a stack with every action skipped does not count as a day.
    const alreadyLogged = evening ? eveningDone : completedToday;
    const points = nowDone.length === 0 || alreadyLogged ? 0 : evening ? 10 : Math.max(10, nowDone.length * 5);
    if (points > 0) { if (evening) completeEvening(); else logDailyCompletion(points, nowDone); }
    setResult({ done: nowDone.length, points });
    if (nowDone.length > 0) {
      haptic(300);
      [0.1, 0.9].forEach((x) => confetti({ particleCount: 60, spread: 70, origin: { x, y: 0.7 }, colors: ['#10b981', '#f59e0b', '#3b82f6'], disableForReducedMotion: true }));
    }
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const timerProgress = action ? ((action.durationSeconds - timeLeft) / action.durationSeconds) * 100 : 0;

  if (result) {
    const nothing = result.done === 0;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <span className="text-7xl block mb-5" aria-hidden>{nothing ? '👋' : '🎉'}</span>
        <h1 className="text-3xl font-heading font-bold text-foreground mb-2">{nothing ? 'No problem' : evening ? 'Evening done' : 'Stack complete'}</h1>
        <p className="text-foreground/75 mb-3">
          {nothing ? 'You skipped every action, so today is still open. Come back when you have a few minutes.'
            : `You finished ${result.done} of ${currentStack.length} micro-actions.`}
        </p>
        {result.points > 0 && (
          <p className="mb-8">
            <span className="block text-2xl font-heading font-bold text-primary">+{result.points} Growth Score</span>
            <span className="block text-accent font-semibold">🔥 {streak} day streak</span>
          </p>
        )}
        {!nothing && result.points === 0 && <p className="mb-8 text-sm text-foreground/75">Today was already counted, so your score stays the same.</p>}
        <div className="space-y-3 w-full max-w-xs mt-2">
          {!nothing && (
            <button
              onClick={async () => {
                const text = `I finished my GrowOS stack today: ${result.done} micro-actions.`;
                try {
                  await shareToNative(await generateStreakCard(userName, streak, growthScore), 'Growth Stack Complete!', text);
                } catch {
                  navigator.share?.({ title: 'Growth Stack Complete!', text, url: 'https://grow-plan.gearuptogrow.com' }).catch(() => undefined);
                }
              }}
              className="w-full min-h-[48px] rounded-xl bg-secondary text-foreground font-medium flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" aria-hidden /> Share
            </button>
          )}
          <button onClick={() => setScreen('home')} className="w-full min-h-[48px] rounded-xl gradient-primary text-primary-foreground font-heading font-semibold">
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (!action) return null;

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Header */}
      <div className="flex items-center justify-between p-4">
        <button onClick={() => setScreen('home')} aria-label="Close stack and go home" className="p-3 rounded-lg bg-secondary/50 text-muted-foreground">
          <X className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{currentIndex + 1}/{currentStack.length}</span>
        </div>
        <button
          onClick={() => goNext(false)}
          className="min-h-[44px] px-2 text-sm text-primary font-medium flex items-center gap-1"
        >
          Skip <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="px-4 mb-6">
        <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full gradient-primary rounded-full transition-[width] duration-300"
            style={{ width: `${progress + (timerProgress / currentStack.length)}%` }}
          />
        </div>
        <div className="flex justify-center gap-1.5 mt-3">
          {currentStack.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-all ${
                i < currentIndex ? 'bg-primary' : i === currentIndex ? 'bg-primary scale-125' : 'bg-secondary'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Action Card */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
          <div
            key={currentIndex}
            className="w-full max-w-sm text-center motion-safe:animate-in motion-safe:slide-in-from-right-4 duration-300"
          >
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-6 ${getDimensionBg(action.dimension)} ${getDimensionColor(action.dimension)}`}>
              {action.description}
            </div>

            <span
              className="text-7xl block mb-4"
            >
              {action.emoji}
            </span>
            <h1 className="text-2xl font-heading font-bold text-foreground mb-4">{action.title}</h1>
            <p className="text-foreground/70 leading-relaxed mb-8 text-sm px-2">
              {action.instruction}
            </p>

            {/* Timer Circle */}
            <div className="relative w-44 h-44 mx-auto mb-8">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--secondary))" strokeWidth="3" />
                <circle
                  cx="50" cy="50" r="45" fill="none"
                  stroke="hsl(var(--primary))"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 45}`}
                  strokeDashoffset={`${2 * Math.PI * 45 * (1 - timerProgress / 100)}`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-heading font-bold text-foreground">{formatTime(timeLeft)}</span>
                <span className="text-xs text-muted-foreground mt-1">
                  {isRunning ? 'in progress' : 'tap play'}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-5">
              <button
                onClick={resetTimer}
                aria-label="Restart timer"
                className="p-3 rounded-full bg-secondary text-muted-foreground hover:text-foreground transition-all active:scale-90"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                onClick={() => { setIsRunning(!isRunning); haptic(30); }}
                aria-label={isRunning ? 'Pause timer' : 'Start timer'}
                className="p-6 rounded-full gradient-primary text-primary-foreground glow-primary hover:opacity-90 transition-all"
              >
                {isRunning ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-0.5" />}
              </button>
              <button
                onClick={() => goNext(true)}
                className="min-h-[48px] px-4 rounded-full bg-secondary text-foreground text-sm font-semibold flex items-center gap-1.5 hover:bg-secondary/80 active:scale-95 transition-transform"
              >
                <Check className="w-5 h-5 text-primary" aria-hidden /> Done
              </button>
            </div>
          </div>
      </div>
    </div>
  );
}
