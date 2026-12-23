import { useGrowOS, type AppScreen } from '@/lib/growos-context';
import { BookOpen, Home, ListChecks, Mail, User } from 'lucide-react';

const ITEMS: { icon: typeof Home; label: string; screen: AppScreen; also?: AppScreen[] }[] = [
  { icon: Home, label: 'Home', screen: 'home' },
  { icon: ListChecks, label: 'Protocols', screen: 'protocols', also: ['protocol-day'] },
  { icon: Mail, label: 'Academy', screen: 'email-academy' },
  { icon: BookOpen, label: 'Journal', screen: 'journal' },
  { icon: User, label: 'Profile', screen: 'profile', also: ['analytics'] },
];
export const NAV_SCREENS: AppScreen[] = ITEMS.flatMap((i) => [i.screen, ...(i.also ?? [])]);

export default function BottomNav() {
  const { screen, setScreen } = useGrowOS();
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t border-border/50 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-md mx-auto flex justify-around">
        {ITEMS.map(({ icon: Icon, label, screen: target, also }) => {
          const current = screen === target || Boolean(also?.includes(screen));
          return (
            <button key={label} onClick={() => setScreen(target)} aria-current={current ? 'page' : undefined}
              className={`min-w-[56px] min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-lg transition-colors ${current ? 'text-primary' : 'text-foreground/65 hover:text-foreground'}`}>
              <Icon className="w-5 h-5" aria-hidden />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
