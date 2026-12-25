import { useGrowOS } from '@/lib/growos-context';
import { buildStack, goalDimension, MOODS, MOOD_LABELS, stackMinutes } from '@/lib/stack';
import { Zap } from 'lucide-react';

export default function StateCheckIn({ onComplete }: { onComplete: () => void }) {
  const { energy, setEnergy, clarity, setClarity, mood, setMood, timeAvailable, setTimeAvailable, setCurrentStack, primaryGoal } = useGrowOS();
  const preview = buildStack({ energy, clarity, mood, timeAvailable, goal: primaryGoal });
  const goal = goalDimension(primaryGoal);

  const handleStart = () => {
    setCurrentStack(preview);
    onComplete();
  };

  return (
    <div
      className="glass-card p-6 space-y-6"
    >
      <div className="text-center">
        <h3 className="text-lg font-heading font-bold text-foreground">Quick State Check-In</h3>
        <p className="text-sm text-muted-foreground">30 seconds to personalize your stack</p>
      </div>

      {/* Energy */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-foreground">⚡ Energy Level</span>
          <span className="text-sm text-primary font-semibold">{energy}/5</span>
        </div>
        <input
          type="range" min={1} max={5} value={energy} aria-label="Energy level"
          onChange={e => setEnergy(Number(e.target.value))}
          className="block w-full h-2 box-content p-[18px] mt-[-8px] mb-[-12px] -mx-[18px] bg-clip-content rounded-full appearance-none bg-secondary cursor-pointer accent-primary [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>Drained</span><span>Energized</span>
        </div>
      </div>

      {/* Clarity */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-foreground">🧠 Mental Clarity</span>
          <span className="text-sm text-primary font-semibold">{clarity}/5</span>
        </div>
        <input
          type="range" min={1} max={5} value={clarity} aria-label="Mental clarity"
          onChange={e => setClarity(Number(e.target.value))}
          className="block w-full h-2 box-content p-[18px] mt-[-8px] mb-[-12px] -mx-[18px] bg-clip-content rounded-full appearance-none bg-secondary cursor-pointer accent-primary [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>Foggy</span><span>Sharp</span>
        </div>
      </div>

      {/* Mood */}
      <div>
        <span className="text-sm font-medium text-foreground block mb-3">😊 Mood</span>
        <div className="flex justify-between">
          {MOODS.map((m, i) => (
            <button
              key={m}
              onClick={() => setMood(m)}
              aria-label={MOOD_LABELS[i]}
              aria-pressed={mood === m}
              className={`text-3xl p-2 rounded-xl transition-all ${mood === m ? 'bg-primary/20 scale-110' : 'hover:bg-secondary'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Time */}
      <div>
        <span className="text-sm font-medium text-foreground block mb-3">⏰ Time Available</span>
        <div className="grid grid-cols-4 gap-2">
          {[5, 10, 15, 20].map(t => (
            <button
              key={t}
              onClick={() => setTimeAvailable(t)}
              aria-pressed={timeAvailable === t}
              className={`min-h-[44px] py-2.5 rounded-lg text-sm font-semibold transition-all ${
                timeAvailable === t ? 'gradient-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {t} min
            </button>
          ))}
        </div>
      </div>

      {/* Live preview: exactly the stack the button creates */}
      <div className="bg-primary/5 rounded-xl p-3 border border-primary/10" aria-live="polite">
        <p className="text-xs text-primary font-semibold mb-1">Your stack: {preview.length} actions, {stackMinutes(preview)} min</p>
        <p className="text-xs text-foreground/75">{preview.map(a => a.title).join(' • ')}</p>
        {goal && <p className="text-xs text-foreground/75 mt-1">Weighted towards your goal: {goal}.</p>}
      </div>

      <button
        onClick={handleStart}
        className="w-full py-3.5 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold flex items-center justify-center gap-2 glow-primary hover:opacity-90 transition-all active:scale-[0.98]"
      >
        <Zap className="w-5 h-5" />
        Generate My Growth Stack
      </button>
    </div>
  );
}
