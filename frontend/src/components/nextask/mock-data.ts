export type Priority = "critical" | "high" | "normal" | "low";

export type Task = {
  id: string;
  title: string;
  subtitle: string;
  effortHours: number;
  dueAt: number; // epoch ms
  priority: Priority;
};

export type Goal = {
  id: string;
  category: string;
  title: string;
  progress: number; // 0-100
  meta: string;
};

export type Alert = {
  id: string;
  title: string;
  body: string;
  primary: string;
  secondary: string;
};

export type InboxItem = {
  id: string;
  subject: string;
  from: string;
  time: string;
  quote: string;
  commitment: string;
};

const now = Date.now();
const m = (mins: number) => now + mins * 60_000;

export const BRIEF =
  "Good afternoon. You have two critical windows remaining before EOD. The stability patch v2.4 deployment was successful this morning. I've triaged the follow-up feedback from the SRE team — Sarah flagged a potential latency regression that matches your 11 AM dashboard view. I suggest prioritizing the technical debt review at 2 PM over the marketing sync to keep the momentum.";

export const TASKS: Task[] = [
  {
    id: "t1",
    title: "Technical Debt Review",
    subtitle: "Stability Patch · Phase 2",
    effortHours: 2,
    dueAt: m(45),
    priority: "critical",
  },
  {
    id: "t2",
    title: "Q3 Budget Forecast",
    subtitle: "Finance Alignment",
    effortHours: 1.5,
    dueAt: m(60 * 22),
    priority: "high",
  },
  {
    id: "t3",
    title: "Design Hand-off Review",
    subtitle: "Motion tokens · Helios",
    effortHours: 0.75,
    dueAt: m(60 * 3),
    priority: "high",
  },
  {
    id: "t4",
    title: "1:1 with Marco",
    subtitle: "Career planning",
    effortHours: 0.5,
    dueAt: m(60 * 5),
    priority: "normal",
  },
  {
    id: "t5",
    title: "Update Hiring Pipeline",
    subtitle: "Backend role · Stage 2",
    effortHours: 0.5,
    dueAt: m(60 * 30),
    priority: "low",
  },
];

export const GOALS: Goal[] = [
  {
    id: "g1",
    category: "Infrastructure",
    title: "Cloud Migration",
    progress: 64,
    meta: "4 targets remaining this week",
  },
  {
    id: "g2",
    category: "Performance",
    title: "Team Velocity",
    progress: 42,
    meta: "On track for sprint milestone",
  },
];

export const ALERTS: Alert[] = [
  {
    id: "a1",
    title: "Unresolved Conflict",
    body: "Engineering sync overlaps with Q3 Budget Review at 14:00.",
    primary: "Reschedule",
    secondary: "Dismiss",
  },
  {
    id: "a2",
    title: "Deadline Risk",
    body: "Tech Debt Review (2h) cannot fit before 14:00 deadline.",
    primary: "Approve Split",
    secondary: "Ignore",
  },
];

export const INBOX: InboxItem[] = [
  {
    id: "i1",
    subject: "Re: Design Hand-off",
    from: "Alex Rivers",
    time: "11:42",
    quote: "Need your final eyes on the motion tokens before the engineering hand-off at 4 PM.",
    commitment: "Review motion tokens by 16:00",
  },
  {
    id: "i2",
    subject: "Board Deck — final review",
    from: "Marco Reyes",
    time: "10:58",
    quote: "Can you send over the final board deck by EOD Tuesday?",
    commitment: "Send board deck by Tue EOD",
  },
  {
    id: "i3",
    subject: "Latency regression?",
    from: "Sarah Kim",
    time: "09:21",
    quote: "Seeing p99 climb on the auth path post-deploy. Can we sync?",
    commitment: "Investigate p99 auth latency",
  },
  {
    id: "i4",
    subject: "Weekly Operational Sync",
    from: "Calendar Agent",
    time: "09:00",
    quote: "Recurring sync — no agenda items added.",
    commitment: "Archive recurring sync",
  },
];

export const TELEMETRY = [
  { label: "Inbound Commits", value: "14", tone: "accent" as const },
  { label: "Risk Score", value: "Minimal", tone: "warn" as const },
  { label: "Last Sync", value: "2m ago", tone: "dim" as const },
];

export const THINKING_STATES = [
  "Q3_FORECAST",
  "INBOX_SCAN",
  "RISK_EVAL",
  "BRIEF_COMPOSE",
  "CAL_RECONCILE",
];
