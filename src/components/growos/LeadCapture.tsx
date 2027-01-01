import { useCallback, useEffect, useRef, useState } from 'react';
import { gaEvent } from '@/lib/ga';
import { useGrowOS } from '@/lib/growos-context';
import { saveLead, sendAcademyLesson } from '@/lib/academy-api';
import { Mail, ArrowRight, Shield, Sparkles, Check, Loader2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PRIVACY_URL } from '../../../shared/catalog';


const SIGNUP_FAILED = 'Your result is ready, but the e-mail course could not be set up. You can join again from the Academy tab.';

export default function LeadCapture() {
  const {
    userName,
    userEmail,
    archetype,
    primaryGoal,
    setScreen,
    setUserEmail,
    setSubscribedToAcademy,
    subscribedToAcademy,
    leadCaptureStage,
    setLeadCaptureStage,
  } = useGrowOS();
  const [email, setEmail] = useState('');
  const [optIn, setOptIn] = useState(false); // consent must be an active choice
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMidQuiz = leadCaptureStage === 'mid-quiz';
  const autoSubmitted = useRef(false);

  // Email regex helper
  const isValidEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const sendAcademyEmail = useCallback((emailAddress: string) => sendAcademyLesson({
    email: emailAddress,
    name: userName || 'Grower',
    archetypeId: archetype?.id || 'evolver',
    archetypeName: archetype?.name || 'The Evolver',
    primaryGoal: primaryGoal || 'mindset',
    tzOffset: new Date().getTimezoneOffset(),
  }), [archetype, primaryGoal, userName]);

  // If the visitor captured an email after Question 2, finish the sequence
  // server-side after the final archetype is calculated without asking twice.
  useEffect(() => {
    if (isMidQuiz || !userEmail || !archetype || !subscribedToAcademy || autoSubmitted.current) return;
    autoSubmitted.current = true;
    setIsLoading(true);
    sendAcademyEmail(userEmail)
      .catch((sendError) => {
        console.warn('GrowOS Academy delivery failed:', sendError);
        setSubscribedToAcademy(false);
        toast.error(SIGNUP_FAILED);
      })
      .finally(() => {
        setIsLoading(false);
        setScreen('archetype-reveal');
      });
  }, [isMidQuiz, userEmail, archetype, subscribedToAcademy, sendAcademyEmail, setScreen, setSubscribedToAcademy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    // The e-mail is optional: nothing typed and no course asked for is the same as the skip link.
    if (!trimmedEmail && !optIn) {
      handleSkip();
      return;
    }
    if (!trimmedEmail) {
      setError('Email address is required.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);

    const normalizedEmail = trimmedEmail.toLowerCase();
    // The lead endpoint adds the address to the Academy mailing list, so it is only called with consent.
    if (optIn) {
      await saveLead({
        email: normalizedEmail,
        name: userName || 'Grower',
        archetype: isMidQuiz ? 'quiz-in-progress' : archetype?.id || 'evolver',
        primary_goal: isMidQuiz ? 'pending' : primaryGoal || 'mindset',
      });
    }

    if (isMidQuiz) {
      if (optIn) gaEvent('generate_lead', { lead_source: 'quiz_mid' });
      setUserEmail(normalizedEmail);
      setSubscribedToAcademy(optIn);
      setIsLoading(false);
      setLeadCaptureStage('results');
      toast.success('Saved. Continue the assessment to reveal your path.');
      setScreen('quiz');
      return;
    }

    autoSubmitted.current = true; // sent here, so the effect above must not send it again
    let joined = optIn;
    if (optIn) {
      try {
        await sendAcademyEmail(normalizedEmail);
        gaEvent('generate_lead', { lead_source: 'quiz_results' });
      } catch (sendError) {
        console.warn('GrowOS Academy delivery failed:', sendError);
        joined = false;
      }
    }
    setUserEmail(normalizedEmail);
    setSubscribedToAcademy(joined);
    setIsLoading(false);
    if (optIn && !joined) toast.error(SIGNUP_FAILED);
    else toast.success('Your result is ready.');
    setScreen('archetype-reveal');
  };

  const handleSkip = () => {
    // Graceful skip option for high-trust user experience
    setSubscribedToAcademy(false);
    if (isMidQuiz) {
      setLeadCaptureStage('results');
      setScreen('quiz');
    } else {
      setScreen('archetype-reveal');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 rounded-full bg-accent/5 blur-3xl" />
      </div>

      <div
        className="relative z-10 max-w-md w-full"
      >
        {/* DNA completed header */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-3"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isMidQuiz ? 'Your personalized path starts here' : 'Growth DNA Analysis Complete'}
          </div>
          <h1 className="text-3xl font-heading font-bold text-foreground">
            {isMidQuiz ? 'Want the free course as well?' : 'Your result is ready'}
          </h1>
          <p className="text-muted-foreground text-sm mt-2 leading-relaxed">
            {isMidQuiz
              ? <>This step is optional. Leave your email if you want the free 7-day course, or skip it and go on with the questions. Your answers are already saved on this device.</>
              : <>Hey <span className="text-foreground font-semibold">{userName || 'Grower'}</span>, you can see your result now. Leave your email only if you also want the free 7-day course.</>}
          </p>
        </div>

        {/* Lead Capture Form Card */}
        <div className="glass-card p-6 relative overflow-hidden border-border/80">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/3 to-accent/3 pointer-events-none" />
          
          <div className="relative z-10 space-y-5">
            {/* Offer Stack Checklist */}
            <div className="space-y-3">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">What you're getting:</p>
              {(isMidQuiz ? [
                { title: 'Free 7-day email course', desc: 'One short lesson a day, matched to your result' },
                { title: 'Only if you tick the box', desc: 'Without your consent we send you nothing' },
                { title: 'Easy to stop', desc: 'Every email has a one-click unsubscribe link' }
              ] : [
                { title: 'Your archetype card', desc: 'Your strengths and the habits to watch' },
                { title: 'Growth report (PDF)', desc: 'Your score, streak and finished stacks. Download it any time from Profile' },
                { title: '7-day email course', desc: 'One short practical lesson a day, if you tick the box below' }
              ]).map((item, idx) => (
                <div key={idx} className="flex gap-2.5 items-start">
                  <div className="w-5 h-5 rounded-full bg-emerald-500/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground leading-tight">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <hr className="border-border/40" />

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Input wrapper */}
              <div className="space-y-1">
                <label htmlFor="lead-email" className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground/60" />
                  <input
                    id="lead-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    className="w-full pl-11 pr-5 py-3.5 rounded-xl bg-secondary border border-border text-foreground text-base placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Opt-in check */}
              <label className="flex items-start gap-3 cursor-pointer select-none group">
                <input
                  type="checkbox"
                  checked={optIn}
                  onChange={(e) => setOptIn(e.target.checked)}
                  disabled={isLoading}
                  className="sr-only peer"
                />
                <div aria-hidden className={`peer-focus-visible:ring-2 peer-focus-visible:ring-primary w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                  optIn ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40 hover:border-muted-foreground/60'
                }`}>
                  {optIn && <Check className="w-3.5 h-3.5" />}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    Send me the free 7-day course by email
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">
                    One short lesson a day, matched to your archetype. Free. Unsubscribe any time.
                  </p>
                </div>
              </label>

              {/* Form level error */}
              {error && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 rounded-xl gradient-primary text-primary-foreground font-heading font-semibold text-base flex items-center justify-center gap-2 glow-primary hover:opacity-95 transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    One moment...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4.5 h-4.5" />
                    {isMidQuiz ? 'Continue' : 'Show my result'}
                    <ArrowRight className="w-4.5 h-4.5" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Skip button & privacy section */}
        <div className="text-center mt-5 space-y-4">
          <button
            onClick={handleSkip}
            disabled={isLoading}
            className="min-h-[44px] px-3 text-sm text-foreground/80 hover:text-foreground font-medium underline transition-colors"
          >
            {isMidQuiz ? 'Skip email and continue the assessment' : 'Skip email and just show my results'}
          </button>
          
          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-emerald-400" />
              <a href={PRIVACY_URL} target="_blank" rel="noopener" className="inline-flex min-h-[44px] items-center underline underline-offset-2 hover:text-foreground">Privacy policy</a>
            </div>
            <span>•</span>
            <span>No spam, unsubscribe with one click</span>
          </div>
        </div>
      </div>
    </div>
  );
}
