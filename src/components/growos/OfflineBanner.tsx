import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/use-online-status';

// CSS entrance (tailwindcss-animate) instead of framer-motion: this banner is in the first-load bundle.
export default function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-50 bg-amber-500/95 text-amber-950 text-xs font-semibold py-2 px-4 text-center shadow-lg animate-in fade-in slide-in-from-top-4 duration-300"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="w-3.5 h-3.5" />
        Offline — your progress is saved locally and will keep working.
      </span>
    </div>
  );
}
