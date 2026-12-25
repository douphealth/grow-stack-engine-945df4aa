import { Suspense, useState } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import { later } from '@/lib/later';
import { Sparkles, ArrowRight } from 'lucide-react';

const RestorePurchase = later(() => import('./RestorePurchase'));

export default function WelcomeScreen() {
  const { setScreen, setUserName } = useGrowOS();
  const [name, setName] = useState('');
  const [showRestore, setShowRestore] = useState(false);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-accent/5 blur-3xl" />
      </div>

      {/* The hero and tagline paint at once (the tagline is the LCP element; index.html has the same
          markup as a static first paint). Only the cards and the form fade in, with CSS, so this screen
          needs no animation library. Keep index.html's #root markup in sync with this file. */}
      <div className="relative z-10 text-center max-w-md w-full">
        {/* Logo */}
        <div className="mb-8">
          <img
            src="/logo-160.webp"
            alt="GearUpToGrow logo"
            width={80}
            height={80}
            fetchPriority="high"
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-4 object-contain bg-white shadow-lg"
          />
          <h1 className="text-4xl font-heading font-bold gradient-text">GrowOS</h1>
          <p className="text-muted-foreground mt-1 text-sm tracking-wider uppercase">Your Personal Growth Operating System</p>
        </div>

        {/* Tagline */}
        <p className="text-xl font-heading text-foreground/90 mb-2">10 minutes. Every dimension of your life.</p>
        <p className="text-lg font-heading text-accent font-semibold mb-10">Stacked.</p>

        {/* Features */}
        <div className="grid grid-cols-3 gap-3 mb-10 animate-in fade-in slide-in-from-bottom-4 duration-300">
          {[
            { emoji: '🧠', label: 'Adapts to you' },
            { emoji: '⚡', label: 'Micro-Actions' },
            { emoji: '📊', label: 'Track Growth' },
          ].map((f) => (
            <div key={f.label} className="glass-card p-3 text-center">
              <span className="text-2xl">{f.emoji}</span>
              <p className="text-xs text-muted-foreground mt-1">{f.label}</p>
            </div>
          ))}
        </div>

        {/* Name Input */}
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <input
            type="text"
            placeholder="What's your name?"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-5 py-4 rounded-xl bg-secondary border border-border text-foreground text-center text-lg font-medium placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
          />
          <button
            onClick={() => {
              setUserName(name.trim() || 'Grower');
              setScreen('quiz');
            }}
            className="w-full py-4 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold text-lg flex items-center justify-center gap-2 glow-primary hover:opacity-90 transition-all active:scale-[0.98]"
          >
            <Sparkles className="w-5 h-5" />
            Discover Your Growth DNA
            <ArrowRight className="w-5 h-5" />
          </button>
          {/* The purchase e-mail sends buyers with a new phone or browser here. */}
          <button onClick={() => setShowRestore((v) => !v)} aria-expanded={showRestore} className="tap min-h-[32px] text-xs font-semibold text-primary">
            Already bought PRO? Restore purchase
          </button>
          {showRestore && <Suspense fallback={null}><RestorePurchase /></Suspense>}
          <p className="text-xs text-muted-foreground">
            Powered by <a href="https://gearuptogrow.com" target="_blank" rel="noopener noreferrer" className="tap text-primary hover:underline">gearuptogrow.com</a>
          </p>
        </div>
      </div>
    </div>
  );
}
