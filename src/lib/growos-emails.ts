import { GrowthArchetype } from './growos-data';

export interface EmailTemplate {
  day: number;
  subject: string;
  badge: string;
  preheader: string;
  rawBody: string; // Used for text copy
}

// Archetype-specific shadow traits, struggles, and solutions
export const ARCHETYPE_SHADOWS: Record<string, { shadow: string; struggle: string; recommendedAction: string; actionEmoji: string; rationale: string }> = {
  driver: {
    shadow: "push yourself to burnout by neglecting rest and recovery",
    struggle: "working late, skipping lunch, or feeling guilty/anxious when you aren't actively being productive",
    recommendedAction: "Micro-Meditation (3 mins) to slow down on purpose",
    actionEmoji: "🧘",
    rationale: "Drivers often skip rest because it feels unproductive. Three quiet minutes of slow breathing is a small, planned pause, and it is easier to keep than a promise to 'rest more'."
  },
  thinker: {
    shadow: "fall into 'analysis paralysis' and overanalyze things instead of taking action",
    struggle: "researching endlessly, stalling on decisions, or waiting for the 'perfect' plan that doesn't exist",
    recommendedAction: "#1 Priority Commit (1 min) to force immediate action",
    actionEmoji: "🔥",
    rationale: "Planning can feel like progress. Choosing one task and starting it for a minute gives you something real to react to, which more analysis cannot."
  },
  'flow-seeker': {
    shadow: "lose structure and struggle with consistency once the initial burst of motivation fades",
    struggle: "avoiding routines, skipping days when you don't 'feel' like it, or lacking a clear, structured plan",
    recommendedAction: "Time-Block Builder (3 mins) to lock in simple boundaries",
    actionEmoji: "📋",
    rationale: "Inspiration comes and goes. A fixed three-minute start each morning and evening gives you something that happens even on the flat days."
  },
  phoenix: {
    shadow: "let self-doubt and fear of repeating past setbacks hold you back from taking bold new risks",
    struggle: "hesitating to start, worrying about past failures, or doubting your recovery and resilience",
    recommendedAction: "Affirmation Lock-In (90s) to rebuild your core confidence",
    actionEmoji: "💪",
    rationale: "After a setback it is normal to expect the next one. Saying one true sentence about what you can do, then doing one small thing, gives you fresh evidence to go on."
  },
  explorer: {
    shadow: "scatter your energy across too many interests and fail to build deep momentum",
    struggle: "starting multiple new projects but rarely finishing them, or feeling constantly pulled in ten directions",
    recommendedAction: "#1 Priority Commit (1 min) to focus on a single main objective",
    actionEmoji: "🔥",
    rationale: "New ideas are more exciting than half-finished ones. Naming a single priority for the day makes it clear what 'finished' means before the next idea arrives."
  },
  builder: {
    shadow: "become overly rigid and lose spontaneity, playfulness, and joy in your routine",
    struggle: "feeling stressed when schedules shift unexpectedly, or focusing so much on habits that you forget to enjoy the present",
    recommendedAction: "Gratitude Pulse (90s) to shift your focus from systems to appreciation",
    actionEmoji: "🧠",
    rationale: "When routines run by themselves, it is easy to stop noticing them. Naming three good things brings your attention back to why you built the routine."
  },
  spark: {
    shadow: "burn your energy quickly and struggle with consistency and long-term follow-through",
    struggle: "starting with high excitement but abandoning protocols when they get repetitive, boring, or slow",
    recommendedAction: "Time-Block Builder (3 mins) to anchor your energy in a structured path",
    actionEmoji: "📋",
    rationale: "Starting is your strong side. A small block with a clear end makes it easier to come back tomorrow, when the first excitement has gone."
  },
  seedling: {
    shadow: "feel overwhelmed by how far you have to go and lose patience with your progress",
    struggle: "comparing yourself to advanced performers, doubting your progress, or quitting routines early",
    recommendedAction: "Affirmation Lock-In (90s) to remind yourself that growth is a gradual evolution",
    actionEmoji: "💪",
    rationale: "Early progress is hard to see. Repeating one honest, realistic sentence keeps the goal in view while the habit is still new."
  },
  sniper: {
    shadow: "tunnel-vision on a single target and neglect other vital dimensions of your life",
    struggle: "neglecting your mental health, physical wellbeing, or relationships in the relentless pursuit of a goal",
    recommendedAction: "Gratitude Pulse (90s) to re-engage with your environment and relationships",
    actionEmoji: "🧠",
    rationale: "When all your attention goes to one target, other things slip without you noticing. Naming three things you are grateful for is a quick look at the rest of your life."
  },
  evolver: {
    shadow: "fall into perfectionism and feel like you are never doing enough or are never 'good enough'",
    struggle: "nitpicking your daily routine, feeling guilty about minor slips, or constantly seeking the next self-help fix",
    recommendedAction: "Micro-Meditation (3 mins) to practice self-acceptance and presence",
    actionEmoji: "🧘",
    rationale: "If nothing ever feels good enough, more improvement will not fix that feeling. Three minutes of simply noticing your breath is practice in not fixing anything."
  },
  guardian: {
    shadow: "stay inside your comfort zone and avoid positive risk-taking or ambition",
    struggle: "shying away from challenges, avoiding uncomfortable choices, or settling for safety over expansion",
    recommendedAction: "Affirmation Lock-In (90s) to build risk-tolerance and bold self-belief",
    actionEmoji: "💪",
    rationale: "Staying safe is useful until it decides everything. Saying what you want to do, out loud, makes the next small step easier to take."
  },
  alchemist: {
    shadow: "rely on chaos, adrenaline, and crises to motivate you rather than building steady routines",
    struggle: "waiting until the last minute to act, thriving on stress, or struggling with quiet, everyday consistency",
    recommendedAction: "Time-Block Builder (3 mins) to create grounding amidst your creative storm",
    actionEmoji: "📋",
    rationale: "If you only start under pressure, a calm day has nothing to push you. A time block gives you a deadline without the crisis."
  },
};

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    day: 1,
    subject: "🧬 Your {archetype} Growth Blueprint is ready...",
    badge: "🧬 DAY 1: DISCOVERY",
    preheader: "First off, congratulations. Your custom Growth DNA report and 7-day high-performance training starts now.",
    rawBody: `Welcome to GrowOS! We have successfully mapped your Growth DNA. 

Your core archetype is: **{archetype}** (the **{archetype_title}**).

### 🚨 THE BOTTLENECK
As a **{archetype}**, your strengths are **{strengths}**. These are powerful. But your shadow side is **{shadow}**, leading to **{struggle}**. 

If you don't address this pattern, you will stay trapped in the cycle of building short-term momentum only to burn out when stress rises.

### ⚡ THE MICRO-ACTION
Today, we are going to start with **The 90-Second Gratitude Pulse**.
1. Close your eyes and take 3 deep breaths.
2. Identify **3 specific things** you are genuinely grateful for right now.
3. Feel the physical sensation of appreciation in your chest for 10 seconds.

### 🔬 THE SCIENCE
Gratitude is more than a feel-good phrase. Studies of short, regular gratitude practices link them to **better mood and lower reported stress**, and the practice takes under two minutes.

### 🎯 YOUR GROWOS CHALLENGE
Open your GrowOS app, run your morning **Gratitude Pulse** stack, and lock in your Day 1 streak!`
  },
  {
    day: 2,
    subject: "The hidden trap holding {archetype}s back...",
    badge: "⚠️ DAY 2: THE SHADOW",
    preheader: "Every superpower has a shadow side. For you, it's a specific pattern of behavior that drains your energy.",
    rawBody: `Every growth archetype has a default pattern under stress. For **{archetype}s**, it's the tendency to **{shadow}**.

On a day-to-day basis, this manifests as **{struggle}**.

### 🚨 THE BOTTLENECK
When stress increases, you default to this behavior. This is not a defect. It is the other side of what you are good at. Noticing it early makes it easier to stay consistent.

### ⚡ THE MICRO-ACTION
Today, run the **{recommended_action}** in the app.
1. Sit in a comfortable position.
2. Breathe in for 4 seconds, hold for 4 seconds, and exhale slowly for 6 seconds.
3. Repeat this loop 5 times.

### 🔬 THE SCIENCE
{rationale}

### 🎯 YOUR GROWOS CHALLENGE
Open your app, complete your **State Check-In**, and do the recommended micro-action.`
  },
  {
    day: 3,
    subject: "Small habits, massive leverage (try this tomorrow)",
    badge: "🔄 DAY 3: HABIT STACKING",
    preheader: "How to make consistency automatic using the BJ Fogg method. No motivation required.",
    rawBody: `Most people fail at personal growth because they try to change too much too fast. They rely on motivation, which is highly unstable.

We don't do that here. We build *systems*.

### 🚨 THE BOTTLENECK
If you rely on willpower, your habits will fail when you are tired. The solution is to hook new habits onto existing, automated routines.

### ⚡ THE MICRO-ACTION
Today, create a **Habit Stack** matching your goal: **{primary_goal}**.
The formula is:  
**\"After I [Current automated habit], I will [New 2-min micro-action].\"**

For example:
* *"After I pour my morning coffee, I will open GrowOS and run the Time-Block Builder (3 mins)."*
* *"After I close my laptop to end work, I will run the Stress Release stack (2 mins)."*

### 🔬 THE SCIENCE
The routine you already have acts as the reminder, so the new habit needs less willpower to start.

### 🎯 YOUR GROWOS CHALLENGE
Choose your stack, open your dashboard, and write it in your Journal Screen so you commit to it tomorrow morning.`
  },
  {
    day: 4,
    subject: "A 90-second reset for a low moment",
    badge: "🧠 DAY 4: STATE SHIFT",
    preheader: "State dictates story. Stop trying to think your way out of a bad mood. Change this instead.",
    rawBody: `**How you sit, move and breathe affects how you feel.**

When you're sitting hunched over, breathing shallowly, your brain tells a story: *"I'm tired, this is hard, I can't focus."*

### 🚨 THE BOTTLENECK
It is hard to think your way out of a bad mood. Standing up, moving and breathing more slowly first can make it easier.

### ⚡ THE MICRO-ACTION
Try this **90-second reset**:
1. Stand up and roll your shoulders back.
2. Take 3 deep **double-inhales** through your nose (inhale deep, then sniff again quickly), followed by a long, slow sigh out your mouth.
3. Smile for 5 seconds (yes, even if it feels forced!).

### 🔬 THE SCIENCE
A long, slow exhale can help you feel calmer. In a 2023 study, people who practised this kind of sigh for five minutes a day reported a better mood after a month. Three breaths is only a starting point. If you feel dizzy, stop and breathe normally.

### 🎯 YOUR GROWOS CHALLENGE
Complete a **State Check-In** in the app now, do this reset, and check in again to see if anything changed.`
  },
  {
    day: 5,
    subject: "{name}, how you end your day matters",
    badge: "🌅 DAY 5: EVENING SYNC",
    preheader: "A high-performance morning starts the night before. Try the sleep-prep protocol tonight.",
    rawBody: `How you end your day dictates how you start the next one. 

Most people spend the hour before sleep scrolling on their phones. That makes it easy to go to bed later than planned, with a busy head.

### 🚨 THE BOTTLENECK
When tomorrow's tasks are still running through your head, it is harder to fall asleep.

### ⚡ THE MICRO-ACTION
Run this **5-Minute Evening Wind-Down Stack**:
1. **Day Reflection** (2 mins) — write down 1 small win from today.
2. **Stress Release** (2 mins) — take 5 deep breaths, dropping your shoulders.
3. **Tomorrow Prep** (1 min) — write your top 3 priorities for tomorrow to clear your head.

### 🔬 THE SCIENCE
Writing tomorrow's list gets it out of your head. In one small sleep-lab study, people who wrote a to-do list before bed fell asleep faster than people who wrote about what they had already done.

### 🎯 YOUR GROWOS CHALLENGE
Run the **Evening Stack** in GrowOS tonight before bed, so tomorrow is easier to start.`
  },
  {
    day: 6,
    subject: "What gets measured gets managed (your custom radar)",
    badge: "📊 DAY 6: FEEDBACK LOOPS",
    preheader: "Self-awareness is the ultimate competitive advantage. Here is how to audit your trends.",
    rawBody: `We are on Day 6. By now, you've run your stacks and routines a few times. 

But how do you know you're actually growing?

### 🚨 THE BOTTLENECK
Without a record it is easy to feel you are not making progress, even when you are.

### ⚡ THE MICRO-ACTION
Today, open the **Analytics** tab in GrowOS and review:
1. Your **Growth Score** trend line.
2. Your **Growth Radar Chart** showing your strength dimensions.
3. Your **Daily Streak** counter.

### 🔬 THE SCIENCE
Research on goals finds that people who regularly check their progress are more likely to reach them. A streak and a chart make that check quick.

### 🎯 YOUR GROWOS CHALLENGE
Open the **Analytics Screen** in the app, audit your lowest scoring dimension, and select a protocol to build it up.`
  },
  {
    day: 7,
    subject: "The final piece of your GrowOS blueprint 🗝️",
    badge: "🗝️ DAY 7: SYSTEM LOCK-IN",
    preheader: "Your 7-day growth challenge is complete. What is next? A choice between fading and scaling.",
    rawBody: `Today is Day 7. You've completed the GrowOS introductory challenge.

Over the last week, you've analyzed your archetype, practiced habit stacking, tried a 90-second reset, planned an evening and looked at your progress.

### 🚨 THE BOTTLENECK
Consistency is hard when the initial excitement fades. To stay on track, you need a full cockpit of adaptive growth tools.

### ⚡ THE MICRO-ACTION
Make a choice today to upgrade to **GrowOS PRO** for a one-time payment of **$7.99** (lifetime access).
PRO adds:
* **All 10 growth protocols** (the free plan includes 3)
* The **evening wind-down stack**, offered after 6 pm

Everything you used this week (quiz, check-in, morning stack, journal, analytics) stays free.

### 🎯 YOUR GROWOS CHALLENGE
If the free plan helped this week, PRO gives you more protocols to rotate through. If it didn't, keep using the free plan. Either way, run tomorrow's stack.`
  }
];

// Generates a SOTA, highly professional, responsive HTML email in light-theme with high contrast (slate text on white background)
export function generateHtmlEmail(
  day: number,
  userName: string,
  archetype: GrowthArchetype | null,
  primaryGoal: string
): { subject: string; html: string } {
  const template = EMAIL_TEMPLATES.find(t => t.day === day) || EMAIL_TEMPLATES[0];
  const name = userName || "Grower";
  const goal = primaryGoal || "Personal Development";

  const archId = archetype?.id || 'evolver';
  const archName = archetype?.name || "The Evolver";
  const archTitle = archetype?.title || "Growth Maximalist";
  const strengthsStr = archetype?.strengths.join(", ") || "Growth mindset, Self-awareness, Discipline";
  const growthAreasStr = archetype?.growthAreas.join(", ") || "Perfectionism, Present moment, Self-acceptance";

  const shadowMeta = ARCHETYPE_SHADOWS[archId] || {
    shadow: "fall into perfectionism and feel like you are never 'good enough'",
    struggle: "nitpicking your routines, feeling guilty about minor slips, or always seeking the next fix",
    recommendedAction: "Micro-Meditation (3 mins) to practice self-acceptance and presence",
    actionEmoji: "🧘",
    rationale: "Three quiet minutes give you a planned pause in the day."
  };

  const replacements: Record<string, string> = {
    "{name}": name,
    "{archetype}": archName,
    "{archetype_title}": archTitle,
    "{strengths}": strengthsStr,
    "{growth_areas}": growthAreasStr,
    "{primary_goal}": goal,
    "{shadow}": shadowMeta.shadow,
    "{struggle}": shadowMeta.struggle,
    "{recommended_action}": shadowMeta.recommendedAction,
    "{action_emoji}": shadowMeta.actionEmoji,
    "{rationale}": shadowMeta.rationale,
  };

  let subject = template.subject;
  let body = template.rawBody;

  // Replace placeholders in subject and body
  Object.entries(replacements).forEach(([key, val]) => {
    subject = subject.replaceAll(key, val);
    body = body.replaceAll(key, val);
  });

  // Convert text paragraphs/lists into styled HTML blocks
  const htmlParagraphs = body
    .split("\n\n")
    .map(para => {
      // Bold syntax conversion
      let formatted = para.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      
      // Hyperlinks conversion
      formatted = formatted.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" style="color: #10b981; font-weight: 700; text-decoration: none; border-bottom: 1px solid #10b981;">$1</a>');
      
      // Formatting sections with icons
      if (formatted.startsWith("### 🚨 THE BOTTLENECK")) {
        return `
        <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin: 0 0 5px 0; font-size: 13px; font-weight: 800; color: #b45309; text-transform: uppercase; letter-spacing: 1px;">🚨 The Bottleneck</h3>
          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #78350f;">${formatted.replace("### 🚨 THE BOTTLENECK", "").trim()}</p>
        </div>`;
      }
      if (formatted.startsWith("### ⚡ THE MICRO-ACTION")) {
        return `
        <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 18px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin: 0 0 8px 0; font-size: 13px; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: 1px;">⚡ The Micro-Action</h3>
          <div style="margin: 0; font-size: 14.5px; line-height: 1.6; color: #166534;">${formatted.replace("### ⚡ THE MICRO-ACTION", "").trim()}</div>
        </div>`;
      }
      if (formatted.startsWith("### 🔬 THE SCIENCE")) {
        return `
        <div style="background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin: 0 0 5px 0; font-size: 13px; font-weight: 800; color: #0369a1; text-transform: uppercase; letter-spacing: 1px;">🔬 The Scientific Rationale</h3>
          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #075985;">${formatted.replace("### 🔬 THE SCIENCE", "").trim()}</p>
        </div>`;
      }
      
      return `<p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #374151;">${formatted}</p>`;
    })
    .join("");

  const emailHtml = `
  <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
  <html xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
    <title>${subject}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout: fixed; background-color: #f8fafc;">
      <tr>
        <td align="center" style="padding: 30px 10px;">
          <!-- Inner wrapper card - Light Background with Dark Text ensures 100% readability -->
          <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 550px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);">
            
            <!-- Brand top bar -->
            <tr>
              <td style="background: linear-gradient(135deg, #10b981, #059669); height: 6px;"></td>
            </tr>
            
            <!-- Body Content -->
            <tr>
              <td style="padding: 35px 30px;">
                
                <!-- Logo & header -->
                <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 25px;">
                  <tr>
                    <td align="center">
                      <span style="font-size: 28px; display: block; margin-bottom: 4px;">🌱</span>
                      <span style="font-size: 16px; font-weight: 800; color: #1e293b; letter-spacing: 2px; text-transform: uppercase;">GrowOS Academy</span>
                    </td>
                  </tr>
                </table>
                
                <!-- Email Badge -->
                <table border="0" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="background-color: #f0fdf4; border: 1px solid #dcfce7; border-radius: 9999px; padding: 4px 12px; font-size: 10px; font-weight: 800; color: #10b981; text-transform: uppercase; letter-spacing: 0.1em;">
                      ${template.badge}
                    </td>
                  </tr>
                </table>
                
                <!-- Email Subject Heading -->
                <h1 style="font-size: 22px; font-weight: 850; color: #0f172a; line-height: 1.3; margin: 15px 0 20px 0; letter-spacing: -0.02em;">
                  ${subject}
                </h1>
                
                <!-- Email parsed paragraphs -->
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #374151;">
                  ${htmlParagraphs}
                </div>
                
                <!-- Call to action button -->
                <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 30px; text-align: center;">
                  <tr>
                    <td align="center">
                      <a href="https://grow-plan.gearuptogrow.com" style="display: inline-block; background: linear-gradient(135deg, #10b981, #059669); background-color: #10b981; color: #ffffff !important; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 750; font-size: 15px; box-shadow: 0 4px 10px rgba(16, 185, 129, 0.25);">
                        Open My Dashboard
                      </a>
                    </td>
                  </tr>
                </table>

              </td>
            </tr>
            
            <!-- Footer -->
            <tr>
              <td style="background-color: #f1f5f9; padding: 24px 30px; border-top: 1px solid #e2e8f0; text-align: center;">
                <p style="margin: 0; font-size: 11px; color: #64748b; line-height: 1.5;">
                  © 2026 GrowOS. All rights reserved.
                </p>
                <p style="margin: 4px 0 0 0; font-size: 11px; color: #64748b;">
                  Powered by <a href="https://gearuptogrow.com" style="color: #64748b; text-decoration: underline; font-weight: 600;">gearuptogrow.com</a>
                </p>
                <p style="margin: 12px 0 0 0; font-size: 10px; color: #94a3b8;">
                  You are receiving this as part of your 7-Day Growth DNA Academy. <a href="#" style="color: #94a3b8; text-decoration: underline;">Unsubscribe</a> at any time.
                </p>
              </td>
            </tr>
            
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;

  return {
    subject,
    html: emailHtml,
  };
}

export function generatePersonalizedEmail(
  day: number,
  userName: string,
  archetype: GrowthArchetype | null,
  primaryGoal: string
): { subject: string; badge: string; preheader: string; body: string } {
  const template = EMAIL_TEMPLATES.find(t => t.day === day) || EMAIL_TEMPLATES[0];
  const name = userName || "Grower";
  const goal = primaryGoal || "Personal Development";

  const archId = archetype?.id || 'evolver';
  const archName = archetype?.name || "The Evolver";
  const archTitle = archetype?.title || "Growth Maximalist";
  const strengthsStr = archetype?.strengths.join(", ") || "Growth mindset, Self-awareness, Discipline";
  const growthAreasStr = archetype?.growthAreas.join(", ") || "Perfectionism, Present moment, Self-acceptance";

  const shadowMeta = ARCHETYPE_SHADOWS[archId] || {
    shadow: "fall into perfectionism and feel like you are never 'good enough'",
    struggle: "nitpicking your routines, feeling guilty about minor slips, or always seeking the next fix",
    recommendedAction: "Micro-Meditation (3 mins) to practice self-acceptance and presence",
    actionEmoji: "🧘",
    rationale: "Three quiet minutes give you a planned pause in the day."
  };

  const replacements: Record<string, string> = {
    "{name}": name,
    "{archetype}": archName,
    "{archetype_title}": archTitle,
    "{strengths}": strengthsStr,
    "{growth_areas}": growthAreasStr,
    "{primary_goal}": goal,
    "{shadow}": shadowMeta.shadow,
    "{struggle}": shadowMeta.struggle,
    "{recommended_action}": shadowMeta.recommendedAction,
    "{action_emoji}": shadowMeta.actionEmoji,
    "{rationale}": shadowMeta.rationale,
  };

  let subject = template.subject;
  let preheader = template.preheader;
  let body = template.rawBody;

  // Replace placeholders
  Object.entries(replacements).forEach(([key, val]) => {
    subject = subject.replaceAll(key, val);
    preheader = preheader.replaceAll(key, val);
    body = body.replaceAll(key, val);
  });

  return {
    subject,
    badge: template.badge,
    preheader,
    body,
  };
}
