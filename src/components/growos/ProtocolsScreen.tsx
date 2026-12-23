import { useGrowOS } from '@/lib/growos-context';
import { PROTOCOLS, getDimensionColor, getDimensionBg } from '@/lib/growos-data';
import { protocolState } from '@/lib/protocols';
import { Check, ChevronLeft, ChevronRight, Lock } from 'lucide-react';

export default function ProtocolsScreen() {
  const { setScreen, isPro, activeProtocol, protocolProgress, todayKey, openProtocol } = useGrowOS();

  return (
    <div className="min-h-screen pb-28 px-5 pt-6 max-w-md mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setScreen('home')} aria-label="Back to home" className="p-3 rounded-lg bg-secondary text-foreground/70">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-heading font-bold text-foreground">Growth Protocols</h1>
          <p className="text-sm text-foreground/70">One short task a day. Missed a day? Your place is kept.</p>
        </div>
      </div>

      <ul className="space-y-3">
        {PROTOCOLS.map((p) => {
          const st = protocolState(p.id, protocolProgress, todayKey)!;
          const isActive = activeProtocol?.id === p.id;
          const locked = p.isPremium && !isPro;
          return (
            <li key={p.id}>
              <button onClick={() => openProtocol(p.id)}
                className={`w-full glass-card p-4 text-left flex items-start gap-3 hover:bg-secondary/40 transition-colors ${isActive ? 'border-primary/50' : ''}`}>
                <span className="text-3xl" aria-hidden>{p.emoji}</span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-foreground">{p.title}</span>
                    {locked && <span className="flex items-center gap-1 text-[11px] font-bold text-accent"><Lock className="w-3 h-3" aria-hidden />PRO</span>}
                    {st.finished && <Check className="w-4 h-4 text-primary" aria-label="Finished" />}
                  </span>
                  <span className="block text-sm text-foreground/70 mb-2">{p.description}</span>
                  <span className="flex items-center gap-3 text-xs">
                    <span className={`font-medium px-2 py-0.5 rounded-full ${getDimensionBg(p.dimension)} ${getDimensionColor(p.dimension)}`}>{p.dimension}</span>
                    <span className="text-foreground/70">
                      {st.doneCount > 0 ? `${st.doneCount} of ${p.days} days done` : p.duration}{isActive ? ' • active' : ''}
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-5 h-5 text-foreground/60 shrink-0 mt-1" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
