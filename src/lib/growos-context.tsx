import { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback, ReactNode } from 'react';
import { GrowthArchetype, GrowthDimension, MicroAction, MORNING_STACK, EVENING_STACK, EXTRA_ACTIONS, ARCHETYPES } from './growos-data';
import { dayKey, streakFrom } from './dates';
import { useScreenHistory } from './screen-history';
import { buildStack, DEFAULT_CHECKIN } from './stack';
import { protocolState, type ActiveProtocol, type ProtocolProgress } from './protocols';
import type { AddonId, Entitlement } from '../../shared/catalog';
import {
  LICENSE_KEY, DEFAULT_CONFIG, checkoutUrl, claimPurchase, fetchPurchaseConfig, loadLicense, loadPending,
  newRef, redeemRestore, saveLicense, savePending, track, verifyLicense,
  type PurchaseConfig, type StoredLicense,
} from './license';

/** Where PRO came from: a server-verified license, or the pre-2026-11 browser flag (grandfathered). */
export type LicenseSource = 'license' | 'legacy' | null;
/** 'nothing': the visitor opened the "after payment" address, but there is no order to ask Stripe about. */
export type CheckoutStatus = 'idle' | 'waiting' | 'verifying' | 'error' | 'nothing';

export type AppScreen =
  | 'welcome'
  | 'quiz'
  | 'lead-capture'
  | 'archetype-reveal'
  | 'goal-select'
  | 'home'
  | 'checkin'
  | 'execute'
  | 'stack-execution'
  | 'evening-stack'
  | 'protocols'
  | 'protocol-day'
  | 'journal'
  | 'profile'
  | 'upgrade'
  | 'purchase-success'
  | 'analytics'
  | 'email-academy';

export interface JournalEntry {
  id: string;
  text: string;
  prompt: string;
  date: string; // ISO date string
  time: string;
  mood?: string;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  completed: boolean;
  scoreGained: number;
  energy?: number;
  clarity?: number;
  mood?: string;
  stackLength?: number;
  /** Micro-actions finished per dimension (recorded since December 2026). */
  dims?: Partial<Record<GrowthDimension, number>>;
}

/** Today's personalised stack. It expires at local midnight. */
interface DayStack { date: string; ids: string[] }

export interface GrowOSContextValue {
  // Navigation
  screen: AppScreen;
  setScreen: (s: AppScreen) => void;

  // User
  userName: string;
  setUserName: (n: string) => void;

  // Archetype
  archetype: GrowthArchetype | null;
  setArchetype: (a: GrowthArchetype) => void;

  // Goals
  primaryGoal: string;
  setPrimaryGoal: (g: string) => void;

  // Scores
  growthScore: number;
  setGrowthScore: (s: number) => void;
  streak: number;

  // Daily
  completedToday: boolean;
  hasCheckedIn: boolean;
  /** PRO: the evening wind-down stack was finished today. */
  eveningDone: boolean;
  completeEvening: () => void;

  // State check-in
  energy: number;
  setEnergy: (n: number) => void;
  clarity: number;
  setClarity: (n: number) => void;
  mood: string;
  setMood: (m: string) => void;
  timeAvailable: number;
  setTimeAvailable: (n: number) => void;

  // Stack
  currentStack: MicroAction[];
  setCurrentStack: (s: MicroAction[]) => void;

  // Protocol
  activeProtocol: ActiveProtocol | null;
  protocolProgress: ProtocolProgress;
  startProtocol: (id: string) => void;
  restartProtocol: (id: string) => void;
  /** Marks the current day of the active protocol as done (once per calendar day). */
  completeProtocolDay: () => void;
  /** Protocol shown on the protocol-day screen: the active one, or a preview. */
  viewedProtocolId: string | null;
  openProtocol: (id: string) => void;

  // Premium (read-only: only a verified license or the grandfathered legacy flag sets it)
  isPro: boolean;
  entitlements: Entitlement[];
  licenseSource: LicenseSource;
  license: StoredLicense | null;
  purchaseConfig: PurchaseConfig;
  checkoutStatus: CheckoutStatus;
  checkoutError: string | null;
  /** Stripe sent this visitor back, so a payment was most likely made: never ask for a second one while we check. */
  backFromStripe: boolean;
  startCheckout: (addons: AddonId[]) => void;
  checkPurchaseNow: () => Promise<boolean>;
  cancelPendingCheckout: () => void;
  applyLicense: (l: { token: string; entitlements: Entitlement[]; email?: string }) => void;

  // Journal
  journalEntries: JournalEntry[];
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'date'>) => void;

  // Daily logs (for real analytics)
  dailyLogs: DailyLog[];
  logDailyCompletion: (scoreGained: number, done: MicroAction[]) => void;

  // Notifications
  notificationsEnabled: boolean;
  notificationTime: string; // HH:MM
  setNotificationsEnabled: (b: boolean) => Promise<void>;
  setNotificationTime: (t: string) => void;

  // Lead & Academy Email
  userEmail: string;
  setUserEmail: (email: string) => void;
  subscribedToAcademy: boolean;
  setSubscribedToAcademy: (subbed: boolean) => void;
  // Quiz progress survives the email gate between Question 2 and Question 3.
  quizAnswers: Record<number, string>;
  setQuizAnswers: (answers: Record<number, string>) => void;
  quizQuestionIndex: number;
  setQuizQuestionIndex: (index: number) => void;
  leadCaptureStage: 'mid-quiz' | 'results';
  setLeadCaptureStage: (stage: 'mid-quiz' | 'results') => void;
  academyEmailsRead: Record<number, boolean>;
  markEmailAsRead: (day: number) => void;

  // Computed
  todayKey: string;
}

const GrowOSContext = createContext<GrowOSContextValue | undefined>(undefined);

const STORAGE_KEY = 'growos-state-v4';
const JOURNAL_KEY = 'growos-journal-v1';
const LOGS_KEY = 'growos-daily-logs-v1';
const NOTIF_KEY = 'growos-notifications-v1';

let notifTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleDailyNotification(time: string) {
  if (notifTimer) clearTimeout(notifTimer);
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const [h, m] = time.split(':').map(Number);
  const now = new Date();
  const next = new Date();
  next.setHours(h, m, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const delay = next.getTime() - now.getTime();
  notifTimer = setTimeout(() => {
    try {
      new Notification('🌱 Time for your Growth Stack', {
        body: 'A few micro-actions today keep your streak alive.',
        icon: '/favicon.png',
      });
    } catch (e) { console.warn(e); }
    scheduleDailyNotification(time);
  }, delay);
}

export const PROTOCOL_DAY_POINTS = 15;
const ALL_ACTIONS = [...MORNING_STACK, ...EXTRA_ACTIONS, ...EVENING_STACK];

export function GrowOSProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [ready, setReady] = useState(false); // the saved state is read, so the first screen is known
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [subscribedToAcademy, setSubscribedToAcademy] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizQuestionIndex, setQuizQuestionIndex] = useState(0);
  const [leadCaptureStage, setLeadCaptureStage] = useState<'mid-quiz' | 'results'>('results');
  const [academyEmailsRead, setAcademyEmailsRead] = useState<Record<number, boolean>>({});
  const [archetype, setArchetype] = useState<GrowthArchetype | null>(null);
  const [primaryGoal, setPrimaryGoal] = useState('');
  const [growthScore, setGrowthScore] = useState(0);
  const [todayKey, setTodayKey] = useState(() => dayKey());
  const [dayStack, setDayStack] = useState<DayStack | null>(null);
  const [eveningDates, setEveningDates] = useState<string[]>([]);
  const [activeProtocolId, setActiveProtocolId] = useState<string | null>(null);
  const [protocolProgress, setProtocolProgress] = useState<ProtocolProgress>({});
  const [viewedProtocolId, setViewedProtocolId] = useState<string | null>(null);
  const [energy, setEnergy] = useState(3);
  const [clarity, setClarity] = useState(3);
  const [mood, setMood] = useState('😊');
  const [timeAvailable, setTimeAvailable] = useState(10);
  const [license, setLicense] = useState<StoredLicense | null>(null);
  const [legacyPro, setLegacyPro] = useState(false);
  const [purchaseConfig, setPurchaseConfig] = useState<PurchaseConfig>(DEFAULT_CONFIG);
  const [checkoutStatus, setCheckoutStatus] = useState<CheckoutStatus>('idle');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [backFromStripe, setBackFromStripe] = useState(false);
  // Set when the address decides the first screen (Stripe return, purchase e-mail): the saved screen must not replace it.
  const screenFromAddress = useRef(false);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(false);
  const [notificationTime, setNotificationTime] = useState('08:00');

  // A tab left open overnight must move to the new day by itself.
  useEffect(() => {
    const tick = () => setTodayKey(dayKey());
    const id = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, []);

  // Everything about "today" is derived from dated records, so it cannot go stale.
  const completedToday = dailyLogs.some((l) => l.date === todayKey && l.completed);
  const hasCheckedIn = dayStack?.date === todayKey;
  const eveningDone = eveningDates.includes(todayKey);
  const currentStack = useMemo(() => {
    if (dayStack?.date === todayKey) {
      const saved = dayStack.ids.map((id) => ALL_ACTIONS.find((a) => a.id === id)).filter((a): a is MicroAction => Boolean(a));
      if (saved.length) return saved;
    }
    return buildStack({ ...DEFAULT_CHECKIN, goal: primaryGoal });
  }, [dayStack, todayKey, primaryGoal]);
  const setCurrentStack = (st: MicroAction[]) => setDayStack({ date: dayKey(), ids: st.map((a) => a.id) });
  const activeProtocol = useMemo(() => protocolState(activeProtocolId, protocolProgress, todayKey), [activeProtocolId, protocolProgress, todayKey]);
  const streak = useMemo(
    () => streakFrom([...dailyLogs.filter((l) => l.completed).map((l) => l.date), ...eveningDates, ...Object.values(protocolProgress).flat()]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dailyLogs, eveningDates, protocolProgress, todayKey],
  );

  // ── Entitlements ────────────────────────────────────────────────────────────
  const entitlements: Entitlement[] = license?.entitlements?.length
    ? license.entitlements
    : legacyPro ? ['pro'] : [];
  const isPro = entitlements.includes('pro');
  const licenseSource: LicenseSource = license?.entitlements?.includes('pro') ? 'license' : legacyPro ? 'legacy' : null;
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyLicense = useCallback((l: { token: string; entitlements: Entitlement[]; email?: string }) => {
    const stored: StoredLicense = { token: l.token, entitlements: l.entitlements, email: l.email, verifiedAt: Date.now() };
    saveLicense(stored);
    setLicense(stored);
  }, []);

  const finishCheckout = useCallback((r: { token?: string; entitlements?: Entitlement[]; email?: string }) => {
    if (!r.token || !r.entitlements) return false;
    applyLicense({ token: r.token, entitlements: r.entitlements, email: r.email });
    savePending(null);
    if (pollTimer.current) clearTimeout(pollTimer.current);
    setCheckoutStatus('idle');
    setCheckoutError(null);
    setBackFromStripe(false);
    setScreen('purchase-success');
    return true;
  }, [applyLicense]);

  /** One claim attempt for the open checkout (ref) or a Stripe redirect (session_id). */
  const checkPurchaseNow = useCallback(async (sessionId?: string) => {
    const pending = loadPending();
    const sid = sessionId ?? pending?.sessionId;
    if (!pending && !sid) return false;
    setCheckoutStatus('verifying');
    // Stripe's own session id is enough. Sent together with the ref of a second checkout tab, the
    // server answers "mismatch" and a buyer who paid in the first tab would stay locked out.
    const r = await claimPurchase(sid ? { session_id: sid } : { ref: pending!.ref });
    if (r.ok && finishCheckout(r)) return true;
    // A 5xx (other than "not configured") is a temporary server problem, not a verdict: keep waiting.
    const transient = r.error === 'temporarily_unavailable' || (r.status >= 500 && r.error !== 'not_configured');
    if (r.pending || r.error === 'network' || transient) {
      setCheckoutStatus(pending ? 'waiting' : 'idle');
    } else {
      // Stripe does not know this session, or it is for something else: asking again cannot help.
      if (sid && ['unknown_session', 'not_a_growos_purchase', 'bad_request'].includes(r.error ?? '')) savePending(null);
      setCheckoutStatus('error');
      setBackFromStripe(false);
      setCheckoutError(
        r.error === 'not_configured'
          ? 'Purchase verification is not switched on for this preview.'
          : 'We could not confirm this payment automatically. Use "Restore purchase" with the e-mail you paid with, or contact us.',
      );
    }
    return false;
  }, [finishCheckout]);

  // Poll while a checkout tab is open: every 5 s for 30 min, only while this tab is visible.
  const schedulePoll = useCallback((startedAt: number) => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    pollTimer.current = setTimeout(async () => {
      const pending = loadPending();
      if (!pending || Date.now() - startedAt > 30 * 60_000) {
        // A buyer whom Stripe sent back keeps the message and its "Check again" button; an abandoned checkout is dropped.
        if (!pending?.sessionId) setCheckoutStatus((s) => (s === 'waiting' ? 'idle' : s));
        return;
      }
      if (document.visibilityState === 'visible' && (await checkPurchaseNow())) return;
      schedulePoll(startedAt);
    }, 5000);
  }, [checkPurchaseNow]);

  const startCheckout = useCallback((addons: AddonId[]) => {
    // "Reopen checkout" keeps the reference, so paying in either tab unlocks PRO here.
    const pending = { ref: loadPending()?.ref ?? newRef(), addons, startedAt: Date.now() };
    savePending(pending);
    setBackFromStripe(false);
    track('checkout_reached');
    const url = checkoutUrl(addons, pending.ref, userEmail);
    // The empty third argument changes nothing for the browser. It keeps the text `window.open(x,"_blank")` out of the
    // built file, because the live proxy Worker still replaces that text with code that this app no longer contains.
    const w = window.open(url, '_blank', '');
    if (!w) {
      // Popup blocked: pay in this tab. The pending ref survives in localStorage, and the claim
      // runs again when Stripe sends the buyer back (or on the next visit).
      window.location.assign(url);
      return;
    }
    try { w.opener = null; } catch { /* cross-origin already */ }
    setCheckoutError(null);
    setCheckoutStatus('waiting');
    schedulePoll(pending.startedAt);
  }, [userEmail, schedulePoll]);

  const cancelPendingCheckout = useCallback(() => {
    savePending(null);
    if (pollTimer.current) clearTimeout(pollTimer.current);
    setCheckoutStatus('idle');
    setCheckoutError(null);
    setBackFromStripe(false);
  }, []);

  // Boot: stored license, Stripe return (?payment=success&session_id=…), e-mailed restore link (?restore=…).
  useEffect(() => {
    const stored = loadLicense();
    if (stored) {
      setLicense(stored);
      verifyLicense(stored.token).then((r) => {
        if (r.ok && r.valid && r.entitlements) {
          const next = { ...stored, entitlements: r.entitlements, email: r.email ?? stored.email, verifiedAt: Date.now() };
          saveLicense(next); setLicense(next);
        } else if (r.ok && r.valid === false) {
          saveLicense(null); setLicense(null); // refunded or revoked
        } else if (r.status === 401) {
          saveLicense(null); setLicense(null); // forged or tampered token
        }
        // network/not_configured: keep the cached entitlements
      });
    }
    fetchPurchaseConfig().then(setPurchaseConfig);

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id') || undefined;
    const restore = params.get('restore');
    const cameBackFromStripe = params.get('payment') === 'success';
    if (cameBackFromStripe || restore || params.has('purchase') || params.has('payment')) {
      // Redirect parameters are never proof of payment; strip them either way.
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (restore) {
      setCheckoutStatus('verifying');
      redeemRestore(restore).then((r) => {
        if (!(r.ok && finishCheckout(r))) {
          setCheckoutStatus('error');
          setCheckoutError(
            r.status >= 500 || r.error === 'network'
              ? 'Our purchase server is busy right now. Open the link in your e-mail again in a few minutes (it stays valid for 30 minutes).'
              : 'That restore link has expired or was already replaced. Request a new one below.',
          );
          setScreen('upgrade');
        }
      });
    } else if (cameBackFromStripe && (sessionId || loadPending())) {
      // The address is cleaned above, so keep the session id: a reload or a slow server must not lose a paid order.
      if (sessionId) savePending({ ref: newRef(), addons: [], startedAt: Date.now(), ...loadPending(), sessionId });
      // Say "checking" at once. The PRO page also shows "not confirmed yet", the error and "Restore purchase".
      screenFromAddress.current = true;
      setBackFromStripe(true);
      setScreen('upgrade');
      checkPurchaseNow(sessionId).then((ok) => {
        if (!ok && loadPending()) schedulePoll(loadPending()!.startedAt);
      });
    } else if (cameBackFromStripe && !stored) {
      // Somebody opened the "after payment" address without an order: nothing to congratulate on, but maybe a buyer.
      screenFromAddress.current = true;
      setCheckoutStatus('nothing');
      setScreen('upgrade');
    } else if (cameBackFromStripe || params.get('purchase') === 'done') {
      screenFromAddress.current = true;
      setScreen('purchase-success'); // it only congratulates when PRO is active here
    } else {
      const pending = loadPending();
      if (pending && !stored) {
        setBackFromStripe(Boolean(pending.sessionId));
        setCheckoutStatus('waiting');
        // Ask once straight away: a buyer who comes back after the 30 minutes of polling was never asked about again.
        checkPurchaseNow().then((ok) => { if (!ok && loadPending()) schedulePoll(pending.startedAt); });
      }
    }

    // Another tab (e.g. the one Stripe redirected to) stored a license: pick it up here.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LICENSE_KEY) return;
      const l = loadLicense();
      setLicense(l);
      if (l) { savePending(null); setCheckoutStatus('idle'); setBackFromStripe(false); }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.userName) setUserName(data.userName);
        if (data.userEmail) setUserEmail(data.userEmail);
        if (data.subscribedToAcademy !== undefined) setSubscribedToAcademy(data.subscribedToAcademy);
        if (data.quizAnswers) setQuizAnswers(data.quizAnswers);
        if (typeof data.quizQuestionIndex === 'number') setQuizQuestionIndex(data.quizQuestionIndex);
        if (data.leadCaptureStage === 'mid-quiz' || data.leadCaptureStage === 'results') setLeadCaptureStage(data.leadCaptureStage);
        if (data.archetypeId) {
          const found = ARCHETYPES.find(a => a.id === data.archetypeId);
          if (found) setArchetype(found);
        }
        if (data.primaryGoal) setPrimaryGoal(data.primaryGoal);
        if (data.growthScore) setGrowthScore(data.growthScore);
        // Grandfathered: buyers unlocked before verified licensing keep PRO on this device.
        // Nothing sets this flag any more (the ?payment=success grant is gone), so it cannot spread.
        if (data.isPro === true) setLegacyPro(true);
        if (data.activeProtocol?.id) setActiveProtocolId(data.activeProtocol.id);
        if (data.protocolProgress && typeof data.protocolProgress === 'object') setProtocolProgress(data.protocolProgress);
        if (Array.isArray(data.eveningDates)) setEveningDates(data.eveningDates);
        if (data.dayStack?.date && Array.isArray(data.dayStack.ids)) setDayStack(data.dayStack);

        if (screenFromAddress.current) {
          // keep the screen that the address asked for
        } else if (data.userName && data.archetypeId) {
          const transient = ['welcome', 'purchase-success', 'upgrade', 'stack-execution', 'evening-stack', 'protocol-day'];
          setScreen(data.screen && !transient.includes(data.screen) ? data.screen : 'home');
        } else if (data.screen) {
          setScreen(data.screen);
        }
      }

      // Load notification prefs
      const notifRaw = localStorage.getItem(NOTIF_KEY);
      if (notifRaw) {
        const n = JSON.parse(notifRaw);
        if (n.time) setNotificationTime(n.time);
        if (n.enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          setNotificationsEnabledState(true);
          scheduleDailyNotification(n.time || '08:00');
        }
      }

      // Load academy emails read status
      const academyReadRaw = localStorage.getItem('growos-academy-read-v1');
      if (academyReadRaw) {
        setAcademyEmailsRead(JSON.parse(academyReadRaw));
      }

      // Load journal
      const journalRaw = localStorage.getItem(JOURNAL_KEY);
      if (journalRaw) {
        setJournalEntries(JSON.parse(journalRaw));
      }

      // Load daily logs & calculate streak
      const logsRaw = localStorage.getItem(LOGS_KEY);
      if (logsRaw) {
        const logs: DailyLog[] = JSON.parse(logsRaw);
        setDailyLogs(logs);
      }
    } catch (e) {
      console.warn('GrowOS: Failed to load state', e);
    }
    setReady(true);
  }, []);

  // Persist main state
  useEffect(() => {
    if (!userName) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        userName,
        userEmail,
        subscribedToAcademy,
        quizAnswers,
        quizQuestionIndex,
        leadCaptureStage,
        archetypeId: archetype?.id || null,
        primaryGoal,
        growthScore,
        // Only the grandfathered flag is written back; licensed PRO lives in growos-license-v1.
        isPro: legacyPro,
        activeProtocol: activeProtocolId ? { id: activeProtocolId } : null,
        protocolProgress,
        eveningDates,
        dayStack,
        screen,
      }));
    } catch (e) {
      console.warn('GrowOS: Failed to save state', e);
    }
  }, [userName, userEmail, subscribedToAcademy, quizAnswers, quizQuestionIndex, leadCaptureStage, archetype, primaryGoal, growthScore, legacyPro, activeProtocolId, protocolProgress, eveningDates, dayStack, screen]);

  // Persist journal
  useEffect(() => {
    if (journalEntries.length > 0) {
      localStorage.setItem(JOURNAL_KEY, JSON.stringify(journalEntries));
    }
  }, [journalEntries]);

  // Persist daily logs
  useEffect(() => {
    if (dailyLogs.length > 0) {
      localStorage.setItem(LOGS_KEY, JSON.stringify(dailyLogs));
    }
  }, [dailyLogs]);

  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'date'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
    };
    setJournalEntries(prev => [newEntry, ...prev]);
  };

  const logDailyCompletion = (scoreGained: number, done: MicroAction[]) => {
    const today = dayKey();
    const dims: DailyLog['dims'] = {};
    done.forEach((a) => { dims[a.dimension] = (dims[a.dimension] ?? 0) + 1; });
    // Prevent double-logging same day
    if (dailyLogs.some(l => l.date === today && l.completed)) return;

    const newLog: DailyLog = {
      date: today,
      completed: true,
      scoreGained,
      energy,
      clarity,
      mood,
      stackLength: done.length,
      dims,
    };
    setDailyLogs([...dailyLogs, newLog]);
    setGrowthScore((g) => g + scoreGained);
  };

  const completeEvening = () => {
    const today = dayKey();
    if (eveningDates.includes(today)) return;
    setEveningDates([...eveningDates, today]);
    setGrowthScore((g) => g + 10);
  };

  const startProtocol = (id: string) => setActiveProtocolId(id);
  const restartProtocol = (id: string) => {
    setProtocolProgress((p) => ({ ...p, [id]: [] }));
    setActiveProtocolId(id);
  };
  const completeProtocolDay = () => {
    const today = dayKey();
    const now = protocolState(activeProtocolId, protocolProgress, today);
    if (!now || now.doneToday || now.finished) return;
    setProtocolProgress({ ...protocolProgress, [now.id]: [...(protocolProgress[now.id] ?? []), today] });
    setGrowthScore((g) => g + PROTOCOL_DAY_POINTS);
  };
  const openProtocol = (id: string) => { setViewedProtocolId(id); setScreen('protocol-day'); };

  const setNotificationsEnabled = async (enabled: boolean) => {
    if (enabled) {
      if (typeof Notification === 'undefined') {
        console.warn('Notifications unsupported');
        return;
      }
      let perm = Notification.permission;
      if (perm === 'default') perm = await Notification.requestPermission();
      if (perm !== 'granted') return;
      setNotificationsEnabledState(true);
      scheduleDailyNotification(notificationTime);
      localStorage.setItem(NOTIF_KEY, JSON.stringify({ enabled: true, time: notificationTime }));
    } else {
      setNotificationsEnabledState(false);
      if (notifTimer) { clearTimeout(notifTimer); notifTimer = null; }
      localStorage.setItem(NOTIF_KEY, JSON.stringify({ enabled: false, time: notificationTime }));
    }
  };

  const updateNotificationTime = (t: string) => {
    setNotificationTime(t);
    localStorage.setItem(NOTIF_KEY, JSON.stringify({ enabled: notificationsEnabled, time: t }));
    if (notificationsEnabled) scheduleDailyNotification(t);
  };

  const markEmailAsRead = (day: number) => {
    setAcademyEmailsRead(prev => {
      const next = { ...prev, [day]: true };
      localStorage.setItem('growos-academy-read-v1', JSON.stringify(next));
      return next;
    });
  };

  useScreenHistory(
    ready,
    screen === 'quiz' ? `quiz:${quizQuestionIndex}` : screen === 'protocol-day' ? `protocol-day:${viewedProtocolId ?? ''}` : screen,
    (view) => {
      const [to, detail] = view.split(':');
      if (to === 'quiz') setQuizQuestionIndex(Number(detail) || 0);
      if (to === 'protocol-day') setViewedProtocolId(detail || null);
      setScreen(to as AppScreen);
    },
  );

  const navigate = useCallback((s: AppScreen) => {
    if (s === 'upgrade') track('upgrade_clicked');
    setScreen(s);
  }, []);

  const value: GrowOSContextValue = {
    screen, setScreen: navigate,
    userName, setUserName,
    userEmail, setUserEmail,
    subscribedToAcademy, setSubscribedToAcademy,
    quizAnswers, setQuizAnswers,
    quizQuestionIndex, setQuizQuestionIndex,
    leadCaptureStage, setLeadCaptureStage,
    academyEmailsRead, markEmailAsRead,
    archetype, setArchetype,
    primaryGoal, setPrimaryGoal,
    growthScore, setGrowthScore,
    streak,
    completedToday, hasCheckedIn, eveningDone, completeEvening,
    energy, setEnergy,
    clarity, setClarity,
    mood, setMood,
    timeAvailable, setTimeAvailable,
    currentStack, setCurrentStack,
    activeProtocol, protocolProgress, startProtocol, restartProtocol, completeProtocolDay,
    viewedProtocolId, openProtocol,
    isPro, entitlements, licenseSource, license, purchaseConfig,
    checkoutStatus, checkoutError, backFromStripe, startCheckout, checkPurchaseNow: () => checkPurchaseNow(),
    cancelPendingCheckout, applyLicense,
    journalEntries, addJournalEntry,
    dailyLogs, logDailyCompletion,
    notificationsEnabled, notificationTime,
    setNotificationsEnabled, setNotificationTime: updateNotificationTime,
    todayKey,
  };

  return <GrowOSContext.Provider value={value}>{children}</GrowOSContext.Provider>;
}

export function useGrowOS(): GrowOSContextValue {
  const context = useContext(GrowOSContext);
  if (!context) {
    throw new Error('useGrowOS must be used within a <GrowOSProvider>');
  }
  return context;
}
