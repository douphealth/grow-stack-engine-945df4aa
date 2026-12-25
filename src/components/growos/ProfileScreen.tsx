import { useEffect, useState } from 'react';
import { useGrowOS } from '@/lib/growos-context';
import LegalLinks from './LegalLinks';
import RestorePurchase from './RestorePurchase';
import { generateShareCard, generateStreakCard, shareToNative } from '@/lib/share-cards';
import { createBackup, downloadFile, reminderIcs, restoreBackup } from '@/lib/backup';
import { dayKey } from '@/lib/dates';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import {
  ChevronLeft, ChevronRight, Crown, Share2, ExternalLink, BarChart3, Sparkles, Bell, FileDown,
  CalendarPlus, HardDriveDownload, Flame, CheckCircle2, AlertTriangle, XCircle, Info, Send, RefreshCw,
} from 'lucide-react';

type NotifStatus = 'unsupported' | 'granted' | 'denied' | 'default';

function getNotifStatus(): NotifStatus {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as NotifStatus;
}

export default function ProfileScreen() {
  const {
    setScreen, userName, archetype, growthScore, streak, isPro, licenseSource,
    notificationsEnabled, notificationTime, setNotificationsEnabled, setNotificationTime,
    dailyLogs, journalEntries,
  } = useGrowOS();
  const [showRestore, setShowRestore] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isSharingStreak, setIsSharingStreak] = useState(false);
  const [notifStatus, setNotifStatus] = useState<NotifStatus>(getNotifStatus());
  const [now, setNow] = useState(() => new Date());

  // Refresh notification permission status when window regains focus
  useEffect(() => {
    const refresh = () => setNotifStatus(getNotifStatus());
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  useEffect(() => {
    setNotifStatus(getNotifStatus());
  }, [notificationsEnabled]);

  // Tick every 30s so "Next reminder" countdown stays fresh
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const nextReminderAt = (() => {
    if (!notificationsEnabled || notifStatus !== 'granted') return null;
    const [h, m] = notificationTime.split(':').map(Number);
    const next = new Date(now);
    next.setHours(h, m, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    return next;
  })();

  const formatRelative = (target: Date): string => {
    const diffMs = target.getTime() - now.getTime();
    const mins = Math.round(diffMs / 60_000);
    if (mins < 1) return 'in less than a minute';
    if (mins < 60) return `in ${mins} min`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs < 24) return remM ? `in ${hrs}h ${remM}m` : `in ${hrs}h`;
    const days = Math.round(hrs / 24);
    return `in ${days} day${days > 1 ? 's' : ''}`;
  };

  const stats = [
    { label: 'Growth Score', value: growthScore, emoji: '📈' },
    { label: 'Day Streak', value: streak, emoji: '🔥' },
    { label: 'Stacks Done', value: dailyLogs.filter(l => l.completed).length, emoji: '✅' },
    { label: 'Status', value: isPro ? 'PRO' : 'Free', emoji: '💎' },
  ];

  const handleShareDNA = async () => {
    if (!archetype) return;
    setIsSharing(true);
    try {
      const blob = await generateShareCard({ archetype, userName, growthScore, streak });
      await shareToNative(blob, `I'm ${archetype.name}!`, `My Growth DNA: ${archetype.name} — ${archetype.title}`);
    } catch (e) {
      console.error('Share failed:', e);
    } finally {
      setIsSharing(false);
    }
  };

  const handleShareStreak = async () => {
    setIsSharingStreak(true);
    try {
      const blob = await generateStreakCard(userName || 'I', streak, growthScore);
      await shareToNative(
        blob,
        `${streak}-day Growth Streak 🔥`,
        `${streak} days strong on GrowOS — Growth Score ${growthScore}. Build yours at gearuptogrow.com`,
      );
    } catch (e) {
      console.error('Share failed:', e);
    } finally {
      setIsSharingStreak(false);
    }
  };

  // Notification status display logic
  const effectiveStatus: 'enabled' | 'blocked' | 'unsupported' | 'idle' =
    notifStatus === 'unsupported' ? 'unsupported'
    : notifStatus === 'denied' ? 'blocked'
    : notificationsEnabled && notifStatus === 'granted' ? 'enabled'
    : 'idle';

  const statusMeta = {
    enabled:     { icon: CheckCircle2, color: 'text-primary',    bg: 'bg-primary/10',    label: `Reminders ON · daily at ${notificationTime}` },
    idle:        { icon: Info,         color: 'text-muted-foreground', bg: 'bg-secondary', label: 'Reminders not scheduled' },
    blocked:     { icon: XCircle,      color: 'text-destructive', bg: 'bg-destructive/10', label: 'Notifications blocked by browser' },
    unsupported: { icon: AlertTriangle, color: 'text-amber-500',  bg: 'bg-amber-500/10',   label: 'Notifications not supported on this device' },
  }[effectiveStatus];
  const StatusIcon = statusMeta.icon;

  const sendTestReminder = () => {
    if (typeof Notification === 'undefined') {
      toast.error('Notifications not supported in this browser');
      return;
    }
    if (Notification.permission !== 'granted') {
      toast.error('Permission required — enable reminders first');
      return;
    }
    try {
      new Notification('🌱 Test reminder from GrowOS', {
        body: 'Browser reminders arrive while GrowOS is open in a tab.',
        icon: '/favicon.png',
        tag: 'growos-test',
      });
      toast.success('Test reminder sent');
      setNow(new Date());
    } catch (e) {
      console.error(e);
      toast.error('Could not send the test reminder');
    }
  };

  const retryScheduling = async () => {
    try {
      await setNotificationsEnabled(true);
      const next = getNotifStatus();
      setNotifStatus(next);
      if (next === 'granted') {
        toast.success(`Reminders scheduled for ${notificationTime} daily`);
      } else if (next === 'denied') {
        toast.error('Browser is still blocking notifications — see tips below');
      } else {
        toast.message('Permission prompt dismissed — try again when ready');
      }
    } catch (e) {
      console.error(e);
      toast.error('Could not set up reminders');
    }
  };

  return (
    <div className="min-h-screen pb-24 px-5 pt-6 max-w-md mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setScreen('home')} aria-label="Back to home" className="p-3 rounded-lg bg-secondary text-muted-foreground">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-heading font-bold text-foreground">Profile</h1>
      </div>

      {/* Archetype Card */}
      {archetype && (
        <div
          className="glass-card p-6 text-center mb-4 relative overflow-hidden"
        >
          <div className={`absolute inset-0 bg-gradient-to-br ${archetype.color} opacity-10`} />
          <div className="absolute inset-0 opacity-5" style={{
            backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }} />
          <div className="relative z-10">
            <span className="text-5xl block mb-3">{archetype.emoji}</span>
            <h2 className="text-xl font-heading font-bold text-foreground">{userName}</h2>
            <p className={`text-sm font-semibold bg-gradient-to-r ${archetype.color} bg-clip-text text-transparent`}>
              {archetype.name} — {archetype.title}
            </p>
            <button
              onClick={handleShareDNA}
              disabled={isSharing}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-sm text-foreground font-medium hover:bg-secondary/80 transition-all disabled:opacity-50"
            >
              {isSharing ? (
                <div>
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              {isSharing ? 'Generating...' : 'Share DNA Card'}
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="glass-card p-4 text-center"
          >
            <span className="text-2xl">{s.emoji}</span>
            <p className="text-xl font-heading font-bold text-foreground mt-1">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Analytics CTA */}
      <button
        onClick={() => setScreen('analytics')}
        className="w-full glass-card p-4 flex items-center gap-3 mb-4 hover:bg-secondary/50 transition-all"
      >
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
          <BarChart3 className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 text-left">
          <p className="font-semibold text-foreground">Growth Analytics</p>
          <p className="text-sm text-muted-foreground">Track your progress & dimensions</p>
        </div>
      </button>

      {/* Upgrade CTA */}
      {!isPro && (
        <button
          onClick={() => setScreen('upgrade')}
          className="w-full glass-card p-4 flex items-center gap-3 mb-4 hover:bg-secondary/50 transition-all"
        >
          <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
            <Crown className="w-5 h-5 text-accent" />
          </div>
          <div className="flex-1 text-left">
            <p className="font-semibold text-foreground">Upgrade to GrowOS PRO</p>
            <p className="text-sm text-muted-foreground">All protocols and the evening stack, $7.99 once</p>
          </div>
        </button>
      )}

      {/* Restore on a new device; also offered to grandfathered (pre-license) PRO users */}
      {(!isPro || licenseSource === 'legacy') && (
        <div className="mb-4">
          <button onClick={() => setShowRestore(v => !v)} className="w-full min-h-[44px] text-left text-sm font-semibold text-primary px-1 py-2">
            {isPro ? 'Link this PRO to your e-mail (use it on other devices)' : 'Already bought PRO? Restore purchase'}
          </button>
          {showRestore && <RestorePurchase />}
        </div>
      )}

      {/* Daily reminder + status */}
      <div
        className="glass-card p-4 mb-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <Bell className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-foreground">Daily Reminder</p>
            <p className="text-xs text-muted-foreground">Browser notification, while GrowOS is open</p>
          </div>
          <Switch
            aria-label="Daily browser reminder"
            className="tap"
            checked={notificationsEnabled && notifStatus === 'granted'}
            disabled={notifStatus === 'unsupported' || notifStatus === 'denied'}
            onCheckedChange={async (v) => {
              await setNotificationsEnabled(v);
              setNotifStatus(getNotifStatus());
            }}
          />
        </div>

        {/* Status indicator */}
        <div className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 ${statusMeta.bg}`}>
          <StatusIcon className={`w-4 h-4 shrink-0 ${statusMeta.color}`} />
          <p className={`text-xs font-medium ${statusMeta.color}`}>{statusMeta.label}</p>
        </div>

        {/* Next reminder field */}
        {nextReminderAt && (
          <div className="mt-2 flex items-center justify-between rounded-lg px-3 py-2 bg-secondary/50">
            <span className="text-xs text-muted-foreground">Next reminder</span>
            <span className="text-xs font-semibold text-foreground">
              {nextReminderAt.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
              <span className="ml-1.5 text-muted-foreground font-normal">· {formatRelative(nextReminderAt)}</span>
            </span>
          </div>
        )}

        {(
          <div className="mt-3 flex items-center gap-2">
            <label htmlFor="reminder-time" className="text-xs text-foreground/75">Time</label>
            <input
              id="reminder-time"
              type="time"
              value={notificationTime}
              onChange={(e) => e.target.value && setNotificationTime(e.target.value)}
              className="min-h-[44px] bg-secondary text-foreground text-base rounded-md px-3 py-1 border border-border"
            />
          </div>
        )}

        <button
          onClick={() => downloadFile('growos-reminder.ics', 'text/calendar', reminderIcs(notificationTime))}
          className="mt-3 w-full min-h-[48px] rounded-xl gradient-primary text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2"
        >
          <CalendarPlus className="w-4 h-4" aria-hidden /> Add daily reminder to my calendar
        </button>
        <p className="mt-2 text-xs text-foreground/75">The calendar reminder also works when GrowOS is closed.</p>

        {/* Troubleshooting tips */}
        {effectiveStatus === 'blocked' && (
          <div className="mt-3 text-xs text-muted-foreground space-y-1.5 border-t border-border/50 pt-3">
            <p className="font-semibold text-foreground">How to unblock:</p>
            <p>• <span className="font-medium">Desktop:</span> click the lock 🔒 in the address bar → set Notifications to Allow</p>
            <p>• <span className="font-medium">iOS Safari:</span> Settings → Safari → Advanced → Website Data → remove this site, then re-enable here</p>
            <p>• <span className="font-medium">Android Chrome:</span> tap ⋮ → Site settings → Notifications → Allow</p>
          </div>
        )}
        {effectiveStatus === 'unsupported' && (
          <div className="mt-3 text-xs text-muted-foreground border-t border-border/50 pt-3">
            <p>Your current browser doesn't expose the Notification API. Try Chrome, Edge, Firefox, or install GrowOS as an app on iOS 16.4+.</p>
          </div>
        )}
        {effectiveStatus === 'idle' && notifStatus === 'default' && (
          <p className="mt-3 text-xs text-muted-foreground">Toggle on to grant permission and schedule your daily nudge.</p>
        )}
        {/* Action buttons */}
        {notifStatus !== 'unsupported' && (
          <div className="mt-3 flex gap-2">
            {effectiveStatus === 'enabled' && (
              <button
                onClick={sendTestReminder}
                className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-secondary text-foreground text-xs font-medium hover:bg-secondary/80 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                Send test reminder
              </button>
            )}
            {(effectiveStatus === 'idle' || effectiveStatus === 'blocked') && (
              <button
                onClick={retryScheduling}
                className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Turn on browser reminders
              </button>
            )}
          </div>
        )}
      </div>

      {/* Share Streak (native share target) */}
      <button
        onClick={handleShareStreak}
        disabled={isSharingStreak}
        className="w-full glass-card p-4 flex items-center gap-3 mb-3 hover:bg-secondary/50 transition-all disabled:opacity-50"
      >
        <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center">
          {isSharingStreak ? (
            <div>
              <Sparkles className="w-5 h-5 text-orange-400" />
            </div>
          ) : (
            <Flame className="w-5 h-5 text-orange-400" />
          )}
        </div>
        <div className="flex-1 text-left">
          <p className="font-semibold text-foreground">Share Streak Card</p>
          <p className="text-sm text-muted-foreground">
            {streak > 0 ? `Brag about your ${streak}-day streak` : 'Send your Growth Score to a friend'}
          </p>
        </div>
        <Share2 className="w-4 h-4 text-muted-foreground" />
      </button>

      {/* Growth Academy Hub Link */}
      <button
        onClick={() => setScreen('email-academy')}
        className="w-full glass-card p-4 flex items-center gap-3 mb-3 hover:bg-secondary/50 transition-all"
      >
        <div className="w-10 h-10 rounded-xl bg-sky-500/20 flex items-center justify-center">
          <Send className="w-5 h-5 text-sky-400" />
        </div>
        <div className="flex-1 text-left">
          <p className="font-semibold text-foreground">7-Day Growth Academy</p>
          <p className="text-sm text-muted-foreground">Personalized daily email lessons</p>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </button>

      {/* PDF export */}
      <button
        onClick={async () => {
          // The PDF library is large, so it loads only when somebody asks for the report.
          try {
            const { generateGrowthReport } = await import('@/lib/growos-report');
            generateGrowthReport({ userName, archetype, growthScore, streak, isPro, dailyLogs, journalEntries });
          } catch {
            toast.error('The report could not be created. Check your connection and try again.');
          }
        }}
        className="w-full glass-card p-4 flex items-center gap-3 mb-4 hover:bg-secondary/50 transition-all"
      >
        <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
          <FileDown className="w-5 h-5 text-accent" />
        </div>
        <div className="flex-1 text-left">
          <p className="font-semibold text-foreground">Download Growth Report</p>
          <p className="text-sm text-muted-foreground">PDF with stacks, streaks & scores</p>
        </div>
      </button>

      {/* Backup: progress is stored only in this browser */}
      <section aria-labelledby="backup-h" className="glass-card p-4 mb-4">
        <h2 id="backup-h" className="font-semibold text-foreground flex items-center gap-2"><HardDriveDownload className="w-4 h-4 text-primary" aria-hidden />Your data</h2>
        <p className="text-sm text-foreground/75 mt-1 mb-3">Your progress and journal are stored only in this browser. Save a copy before you change phone or clear your browser. The file includes your journal and e-mail, so keep it private.</p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => { downloadFile(`growos-backup-${dayKey()}.json`, 'application/json', createBackup()); toast.success('Backup saved'); }}
            className="min-h-[44px] rounded-lg bg-secondary text-foreground text-sm font-medium">Save a backup</button>
          <label className="min-h-[44px] rounded-lg bg-secondary text-foreground text-sm font-medium flex items-center justify-center cursor-pointer focus-within:ring-2 focus-within:ring-primary">
            Load a backup
            <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file || !window.confirm('Replace the progress on this device with the backup?')) return;
              try { restoreBackup(await file.text()); window.location.reload(); }
              catch { toast.error('This is not a GrowOS backup file. Nothing was changed.'); }
            }} />
          </label>
        </div>
      </section>

      {/* Link to website */}
      <a
        href="https://gearuptogrow.com"
        target="_blank"
        rel="noopener noreferrer"
        className="glass-card p-4 flex items-center gap-3 hover:bg-secondary/50 transition-all"
      >
        <span className="text-2xl">🌐</span>
        <div className="flex-1">
          <p className="font-semibold text-foreground">gearuptogrow.com</p>
          <p className="text-sm text-muted-foreground">Articles, guides & more</p>
        </div>
        <ExternalLink className="w-4 h-4 text-muted-foreground" />
      </a>
      <LegalLinks />
    </div>
  );
}
