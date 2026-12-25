import { useState, useEffect } from 'react';
import { gaEvent } from '@/lib/ga';
import { useGrowOS } from '@/lib/growos-context';
import { generatePersonalizedEmail, EMAIL_TEMPLATES } from '@/lib/growos-emails';
import { saveLead, sendAcademyLesson } from '@/lib/academy-api';
import { ChevronLeft, Mail, MailOpen, Copy, Check, Sparkles, User, Calendar, Play, Crown, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

const ACADEMY_START_KEY = 'growos-academy-start';
const DAY_MS = 86400000;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export default function EmailAcademyHub() {
  const {
    setScreen, userName, userEmail, setUserEmail,
    subscribedToAcademy, setSubscribedToAcademy,
    academyEmailsRead, markEmailAsRead, archetype, primaryGoal,
    growthScore, streak, isPro, dailyLogs, journalEntries
  } = useGrowOS();

  const [selectedDay, setSelectedDay] = useState(1);
  const [copied, setCopied] = useState(false);
  const [subscribeEmail, setSubscribeEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  // Lessons unlock one per calendar day from the day the visitor joined (kept on this device).
  const [startedAt, setStartedAt] = useState<number | null>(() => {
    const v = Number(localStorage.getItem(ACADEMY_START_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  });
  useEffect(() => {
    if (subscribedToAcademy && !startedAt) {
      const now = Date.now();
      localStorage.setItem(ACADEMY_START_KEY, String(now));
      setStartedAt(now);
    }
  }, [subscribedToAcademy, startedAt]);

  // Mark selected email as read when opened
  useEffect(() => {
    if (subscribedToAcademy) {
      markEmailAsRead(selectedDay);
    }
  }, [selectedDay, subscribedToAcademy]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Email copy copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleManualSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subscribeEmail.trim();
    if (!isValidEmail(trimmed)) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setIsSubscribing(true);
    const email = trimmed.toLowerCase();
    const name = userName || 'Grower';
    await saveLead({ email, name, archetype: archetype?.id || 'evolver', primary_goal: primaryGoal || 'mindset' });
    // Day 1 e-mail plus the schedule. The server ignores repeats, so trying again after a failure is safe.
    try {
      await sendAcademyLesson({
        email, name, archetypeId: archetype?.id || 'evolver', archetypeName: archetype?.name || 'The Evolver',
        primaryGoal: primaryGoal || 'mindset', tzOffset: new Date().getTimezoneOffset(),
      });
    } catch (err) {
      console.warn('GrowOS Academy delivery failed:', err);
      setIsSubscribing(false);
      toast.error('We could not sign you up. Please try again in a minute.');
      return;
    }

    gaEvent('generate_lead', { lead_source: 'academy' });
    setUserEmail(trimmed.toLowerCase());
    setSubscribedToAcademy(true);
    setIsSubscribing(false);
    toast.success('You joined the Growth Academy. Day 1 is open below, and lessons arrive by e-mail each morning.');
  };

  // Get active email object
  const activeEmailData = generatePersonalizedEmail(selectedDay, userName, archetype, primaryGoal);

  // Count total read
  const totalRead = EMAIL_TEMPLATES.filter(t => academyEmailsRead[t.day]).length;

  // Day 1 opens on joining; day N opens N-1 calendar days later.
  const unlockTime = (day: number) => startOfDay(startedAt ?? Date.now()) + (day - 1) * DAY_MS;
  const isUnlocked = (day: number) => day === 1 || Date.now() >= unlockTime(day);

  // Parses raw copywriting with markdown into beautiful themed visual blocks for the simulated inbox
  const renderEmailBody = (bodyText: string) => {
    return bodyText.split("\n\n").map((para, idx) => {
      // Process bold elements and links
      const html = escapeHtml(para)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="color: #10b981; font-weight: 700; text-decoration: none; border-bottom: 1px dashed rgba(16, 185, 129, 0.4);">$1</a>');

      if (para.startsWith("### 🚨 THE BOTTLENECK")) {
        const cleanContent = html.replace("### 🚨 THE BOTTLENECK", "").trim();
        return (
          <div key={idx} className="bg-amber-500/10 border-l-4 border-amber-500 p-4.5 rounded-r-xl my-4.5">
            <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>🚨</span> The Bottleneck
            </h4>
            <p className="text-sm text-amber-200/90 leading-relaxed m-0" dangerouslySetInnerHTML={{ __html: cleanContent }} />
          </div>
        );
      }

      if (para.startsWith("### ⚡ THE MICRO-ACTION")) {
        const cleanContent = html.replace("### ⚡ THE MICRO-ACTION", "").trim();
        return (
          <div key={idx} className="bg-emerald-500/10 border-l-4 border-emerald-500 p-4.5 rounded-r-xl my-4.5">
            <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>⚡</span> The Micro-Action
            </h4>
            <div className="text-sm text-emerald-200/90 leading-relaxed" dangerouslySetInnerHTML={{ __html: cleanContent }} />
          </div>
        );
      }

      if (para.startsWith("### 🔬 THE SCIENCE")) {
        const cleanContent = html.replace("### 🔬 THE SCIENCE", "").trim();
        return (
          <div key={idx} className="bg-sky-500/10 border-l-4 border-sky-500 p-4.5 rounded-r-xl my-4.5">
            <h4 className="text-xs font-bold text-sky-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>🔬</span> The Scientific Rationale
            </h4>
            <p className="text-sm text-sky-200/90 leading-relaxed m-0" dangerouslySetInnerHTML={{ __html: cleanContent }} />
          </div>
        );
      }

      if (para.startsWith("### 🎯 YOUR GROWOS CHALLENGE")) {
        const cleanContent = html.replace("### 🎯 YOUR GROWOS CHALLENGE", "").trim();
        return (
          <div key={idx} className="bg-indigo-500/10 border-l-4 border-indigo-500 p-4.5 rounded-r-xl my-4.5">
            <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <span>🎯</span> GrowOS Challenge
            </h4>
            <p className="text-sm text-indigo-200/90 leading-relaxed m-0" dangerouslySetInnerHTML={{ __html: cleanContent }} />
          </div>
        );
      }

      // Default paragraph
      return (
        <p key={idx} className="text-sm text-foreground/80 leading-relaxed mb-4" dangerouslySetInnerHTML={{ __html: html }} />
      );
    });
  };

  return (
    <div className="min-h-screen pb-24 px-5 pt-6 max-w-md mx-auto flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen('home')}
            aria-label="Back to home"
            className="p-3 rounded-lg bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-heading font-bold text-foreground">Growth Academy</h1>
            <p className="text-xs text-muted-foreground">7-day course · one lesson a day</p>
          </div>
        </div>
        
      </div>

      {/* UNSUBSCRIBED PROMO STATE */}
      {!subscribedToAcademy ? (
        <div
          className="flex-1 flex flex-col justify-center text-center space-y-6 py-10"
        >
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto text-3xl">
            📧
          </div>
          <div>
            <h2 className="text-2xl font-heading font-bold text-foreground">Activate Your Academy</h2>
            <p className="text-muted-foreground text-sm mt-2 max-w-sm mx-auto leading-relaxed">
              A short 7-day course written for your Growth DNA{archetype ? <>, <strong className="text-foreground">{archetype.name}</strong></> : null}: one lesson a day by e-mail each morning, also readable here in the app. Unsubscribe any time.
            </p>
          </div>

          <div className="glass-card p-5 text-left max-w-sm mx-auto">
            <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider mb-3">Included in the course:</h3>
            <div className="space-y-2 text-sm text-foreground/80">
              <p className="flex items-center gap-2">🌱 <span className="font-medium">Day 1:</span> Custom Archetype Blueprint</p>
              <p className="flex items-center gap-2">⚠️ <span className="font-medium">Day 2:</span> The Habit That Holds You Back</p>
              <p className="flex items-center gap-2">🔄 <span className="font-medium">Day 3:</span> Atomic Habit Stacking</p>
              <p className="flex items-center gap-2">🧠 <span className="font-medium whitespace-nowrap">Days 4–7:</span> Mood, Sleep & Tracking</p>
            </div>
          </div>

          <form onSubmit={handleManualSubscribe} className="space-y-3 max-w-sm mx-auto w-full">
            <input
              type="email"
              placeholder="Enter your email address"
              aria-label="Email address"
              autoComplete="email"
              value={subscribeEmail}
              onChange={(e) => setSubscribeEmail(e.target.value)}
              disabled={isSubscribing}
              className="w-full px-4 py-3 rounded-xl bg-secondary border border-border text-foreground text-base focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-transparent transition-all text-center"
            />
            <button
              type="submit"
              disabled={isSubscribing}
              className="w-full py-3.5 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold text-sm flex items-center justify-center gap-2 glow-primary hover:opacity-95 transition-all"
            >
              Activate Free Academy
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* EMAIL CLIENT SIMULATOR UI */
        <div className="flex-1 flex flex-col space-y-4 min-h-0">
          
          {/* Progress bar info */}
          <div className="flex items-center justify-between text-xs text-foreground/80 bg-secondary/30 px-3 py-2 rounded-lg">
            <span>Progress: {totalRead} of 7 lessons read</span>
            <span className="font-semibold text-primary">{Math.round((totalRead / 7) * 100)}%</span>
          </div>

          {/* Dual layout */}
          <div className="flex-1 flex flex-col min-h-0 bg-secondary/10 rounded-2xl border border-border/40 overflow-hidden">
            
            {/* Horizontal Day Tabs list */}
            <div className="flex border-b border-border/40 overflow-x-auto shrink-0 scrollbar-none bg-background/50">
              {EMAIL_TEMPLATES.map((item) => {
                const isSelected = selectedDay === item.day;
                const opened = !!academyEmailsRead[item.day];
                const unlocked = isUnlocked(item.day);

                return (
                  <button
                    key={item.day}
                    onClick={() => setSelectedDay(item.day)}
                    className={`flex-1 min-w-[72px] py-3 text-center flex flex-col items-center relative transition-all border-r border-border/20 last:border-r-0 ${
                      isSelected ? 'bg-secondary/60 text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-bold tracking-wider">Day {item.day}</span>
                    <div className="mt-1 relative flex items-center justify-center">
                      {!unlocked ? (
                        <span className="text-[10px] text-muted-foreground">🔒 Locked</span>
                      ) : opened ? (
                        <MailOpen className="w-3.5 h-3.5 text-muted-foreground" />
                      ) : (
                        <div className="relative">
                          <Mail className="w-3.5 h-3.5 text-primary" />
                          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-sky-500 rounded-full animate-pulse" />
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <div
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Email detail viewer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 flex flex-col min-h-0 bg-background/25">
              {!isUnlocked(selectedDay) ? (
                /* LOCKED STATE SCREEN */
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-8">
                  <div className="w-12 h-12 rounded-xl bg-secondary/80 flex items-center justify-center text-xl text-muted-foreground">
                    🔒
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-foreground">Day {selectedDay} opens {new Date(unlockTime(selectedDay)).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
                    <p className="text-muted-foreground text-xs max-w-[240px] mx-auto mt-1">
                      One lesson a day works better than seven at once. It arrives by e-mail that morning, and opens here too.
                    </p>
                  </div>
                </div>
              ) : (
                /* UNLOCKED DETAIL VIEW */
                <div className="flex-1 flex flex-col justify-between space-y-5 min-h-0">
                  
                  {/* Email header metadata */}
                  <div className="space-y-2 pb-4 border-b border-border/30">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full tracking-wider">
                        {activeEmailData.badge}
                      </span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Day {selectedDay} Sequence
                      </span>
                    </div>
                    
                    <h2 className="text-lg font-heading font-bold text-foreground leading-snug">
                      {activeEmailData.subject}
                    </h2>
                    
                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold shrink-0">
                          🌱
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">GrowOS Academy</p>
                          <p className="text-[10px]">academy@gearuptogrow.com</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p>To: {userName}</p>
                        <p className="text-[10px]">{userEmail}</p>
                      </div>
                    </div>
                  </div>

                  {/* Email body */}
                  <div className="flex-1 text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed font-sans min-h-0 overflow-y-auto">
                    {renderEmailBody(activeEmailData.body)}
                  </div>

                  {/* CTAs / Action bar */}
                  <div className="pt-4 border-t border-border/30 space-y-2 shrink-0">
                    {selectedDay === 1 && (
                      <button
                        onClick={async () => {
                          try {
                            const { generateGrowthReport } = await import('@/lib/growos-report');
                            generateGrowthReport({ userName, archetype, growthScore, streak, isPro, dailyLogs, journalEntries });
                            toast.success('Your growth report was downloaded.');
                          } catch {
                            toast.error('The report could not be created. Please try again.');
                          }
                        }}
                        className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        📥 Download my growth report (PDF)
                      </button>
                    )}
                    {selectedDay === 2 && (
                      <button
                        onClick={() => setScreen('home')}
                        className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        <Play className="w-4 h-4" /> Start Recommended Reset Stack
                      </button>
                    )}
                    {selectedDay === 3 && (
                      <button
                        onClick={() => setScreen('home')}
                        className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        <Play className="w-4 h-4" /> Set Up Habit Stack on Dashboard
                      </button>
                    )}
                    {selectedDay === 5 && (
                      <button
                        onClick={() => setScreen('upgrade')}
                        className="w-full py-3 rounded-xl bg-accent text-accent-foreground font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        <Crown className="w-4 h-4 text-accent-foreground" /> Unlock Evening Wind-Down (Go PRO)
                      </button>
                    )}
                    {selectedDay === 6 && (
                      <button
                        onClick={() => setScreen('analytics')}
                        className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        📊 View Growth Analytics Dashboard
                      </button>
                    )}
                    {selectedDay === 7 && (
                      <button
                        onClick={() => setScreen('upgrade')}
                        className="w-full py-3.5 rounded-xl gradient-accent text-accent-foreground font-heading font-bold text-sm flex items-center justify-center gap-1.5 glow-accent hover:opacity-90 transition-all"
                      >
                        <Crown className="w-4.5 h-4.5 text-accent-foreground" /> Upgrade to PRO Lifetime Access — $7.99
                      </button>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCopy(activeEmailData.body)}
                        className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-secondary text-foreground text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary/80 transition-all"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Copied' : 'Copy Email Text'}
                      </button>
                      <a
                        href="https://gearuptogrow.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-secondary text-foreground/80 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary/80 hover:text-foreground transition-all"
                      >
                        🌐 Visit Blog
                      </a>
                    </div>
                  </div>

                </div>
              )}
            </div>

          </div>

        </div>
      )}
    </div>
  );
}
