import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import WelcomeScreen from '@/components/growos/WelcomeScreen';
import OfflineBanner from '@/components/growos/OfflineBanner';
import BottomNav, { NAV_SCREENS } from '@/components/growos/BottomNav';

// Only the welcome screen is in the first-load bundle. Everything else (and framer-motion, ~110 KB,
// which the other screens use) is split out and fetched early in the background, below.
const loadQuiz = () => import('@/components/growos/QuizScreen');
const loadHome = () => import('@/components/growos/HomeScreen');
const QuizScreen = lazy(loadQuiz);
const HomeScreen = lazy(loadHome);
const LeadCapture = lazy(() => import('@/components/growos/LeadCapture'));
const ArchetypeReveal = lazy(() => import('@/components/growos/ArchetypeReveal'));
const GoalSelect = lazy(() => import('@/components/growos/GoalSelect'));
const StackExecution = lazy(() => import('@/components/growos/StackExecution'));
const ProtocolsScreen = lazy(() => import('@/components/growos/ProtocolsScreen'));
const ProtocolDayScreen = lazy(() => import('@/components/growos/ProtocolDayScreen'));
const JournalScreen = lazy(() => import('@/components/growos/JournalScreen'));
const ProfileScreen = lazy(() => import('@/components/growos/ProfileScreen'));
const UpgradeScreen = lazy(() => import('@/components/growos/UpgradeScreen'));
const PurchaseSuccess = lazy(() => import('@/components/growos/PurchaseSuccess'));
const AnalyticsScreen = lazy(() => import('@/components/growos/AnalyticsScreen'));
const EmailAcademyHub = lazy(() => import('@/components/growos/EmailAcademyHub'));

// Returning visitors (saved state) land on Home: start fetching it now, in parallel with React's
// first render. New visitors get the quiz fetched while they read the welcome screen.
const returning = (() => { try { return Boolean(localStorage.getItem('growos-state-v4')); } catch { return false; } })();
if (returning) void loadHome().catch(() => undefined);

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center" role="status" aria-label="Loading">
    <div className="w-8 h-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

function AppRouter() {
  const { screen } = useGrowOS();

  useEffect(() => {
    const idle = (cb: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 300));
    idle(() => { void loadQuiz().catch(() => undefined); void loadHome().catch(() => undefined); });
  }, []);

  // Screens replace each other without a URL change: start each one at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const screens: Record<string, ReactNode> = {
    'welcome': <WelcomeScreen />,
    'quiz': <QuizScreen />,
    'lead-capture': <LeadCapture />,
    'archetype-reveal': <ArchetypeReveal />,
    'goal-select': <GoalSelect />,
    'home': <HomeScreen />,
    'stack-execution': <StackExecution />,
    'evening-stack': <StackExecution evening />,
    'protocols': <ProtocolsScreen />,
    'protocol-day': <ProtocolDayScreen />,
    'journal': <JournalScreen />,
    'profile': <ProfileScreen />,
    'upgrade': <UpgradeScreen />,
    'purchase-success': <PurchaseSuccess />,
    'analytics': <AnalyticsScreen />,
    'email-academy': <EmailAcademyHub />,
  };

  return (
    <>
      <OfflineBanner />
      <Suspense fallback={<Loading />}>
        <main key={screen}>{screens[screen] ?? <HomeScreen />}</main>
      </Suspense>
      {NAV_SCREENS.includes(screen) && <BottomNav />}
    </>
  );
}

export default function Index() {
  return <AppRouter />;
}
