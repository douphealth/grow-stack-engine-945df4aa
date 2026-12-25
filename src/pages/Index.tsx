import { Suspense, useEffect, type ReactNode } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import { later } from '@/lib/later';
import WelcomeScreen from '@/components/growos/WelcomeScreen';
import OfflineBanner from '@/components/growos/OfflineBanner';
import BottomNav, { NAV_SCREENS } from '@/components/growos/BottomNav';

// Only the welcome screen is in the first-load bundle. Everything else (and framer-motion, ~110 KB,
// which the other screens use) is split out and fetched early in the background, below.
const loadQuiz = () => import('@/components/growos/QuizScreen');
const loadHome = () => import('@/components/growos/HomeScreen');
// The screens behind the bottom bar. They are fetched once Home is open, so the app keeps working when the connection drops.
const loadStack = () => import('@/components/growos/StackExecution');
const loadProtocols = () => import('@/components/growos/ProtocolsScreen');
const loadDay = () => import('@/components/growos/ProtocolDayScreen');
const loadJournal = () => import('@/components/growos/JournalScreen');
const loadProfile = () => import('@/components/growos/ProfileScreen');
const loadAcademy = () => import('@/components/growos/EmailAcademyHub');
const DAILY = [loadStack, loadProtocols, loadDay, loadJournal, loadProfile, loadAcademy];
const QuizScreen = later(loadQuiz);
const HomeScreen = later(loadHome);
const LeadCapture = later(() => import('@/components/growos/LeadCapture'));
const ArchetypeReveal = later(() => import('@/components/growos/ArchetypeReveal'));
const GoalSelect = later(() => import('@/components/growos/GoalSelect'));
const StackExecution = later(loadStack);
const ProtocolsScreen = later(loadProtocols);
const ProtocolDayScreen = later(loadDay);
const JournalScreen = later(loadJournal);
const ProfileScreen = later(loadProfile);
const UpgradeScreen = later(() => import('@/components/growos/UpgradeScreen'));
const PurchaseSuccess = later(() => import('@/components/growos/PurchaseSuccess'));
const AnalyticsScreen = later(() => import('@/components/growos/AnalyticsScreen'));
const EmailAcademyHub = later(loadAcademy);

// Returning visitors (saved state) land on Home: start fetching it now, in parallel with React's
// first render. New visitors get the quiz fetched while they read the welcome screen.
const returning = (() => { try { return Boolean(localStorage.getItem('growos-state-v4')); } catch { return false; } })();
if (returning) void loadHome().catch(() => undefined);

const Loading = () => (
  <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center" role="status" aria-label="Loading">
    <div className="w-8 h-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
    {navigator.onLine === false && <p className="text-sm text-foreground/80">This screen opens when the connection is back.</p>}
  </div>
);

function AppRouter() {
  const { screen } = useGrowOS();

  useEffect(() => {
    const idle = (cb: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 300));
    idle(() => { void loadQuiz().catch(() => undefined); void loadHome().catch(() => undefined); });
  }, []);

  const home = screen === 'home';
  useEffect(() => {
    if (!home) return;
    const t = setTimeout(() => DAILY.forEach((load) => void load().catch(() => undefined)), 1500);
    return () => clearTimeout(t);
  }, [home]);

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
