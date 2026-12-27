// The agents that run the business, and who reports to whom.
// One entry per agent: the agents' command line (quizOS: scripts/sys.mjs), the door it
// calls (app/api/system/agent) and the skill files (quizOS: projects/bloomia/agents/<slug>)
// all use these slugs. Each entry is a copy of that agent's agent.json in quizOS: when an
// agent is added there, add it here too, or its posts are refused.

export const OWNER = 'owner'

export interface AgentDef {
  slug: string
  /** Short name shown everywhere */
  name: string
  /** One-line job title */
  role: string
  tier: 'direction' | 'specialist'
  /** Slug of the boss, or 'owner' */
  reportsTo: string
  /** What the agent is for */
  mission: string
  /** When it works */
  cadence: string
  /** Hours without any item after which the dashboard calls the agent late */
  maxSilenceHours: number
  /** Cloud scheduled tasks that run this agent */
  tasks: string[]
  /** Works only when there is something to do: its silence is never lateness */
  onDemand?: boolean
}

const MEETINGS = ['Bloomia · Morning leadership meeting', 'Bloomia · Evening leadership meeting']

export const AGENTS: AgentDef[] = [
  {
    slug: 'chief-of-staff',
    name: 'Chief of Staff',
    role: 'Co-CEO, strategy and steering',
    tier: 'direction',
    reportsTo: OWNER,
    mission:
      "Leads the project's agents. Reads every figure and every qualitative signal, chairs the two daily meetings, settles questions, decides what goes to the owner for approval, and hands in the full report of the day every evening.",
    cadence: 'Chairs the two daily meetings, morning and evening; writes the daily report after the evening meeting',
    maxSilenceHours: 20,
    tasks: MEETINGS,
  },
  {
    slug: 'cmo',
    name: 'CMO',
    role: 'Growth, revenue and acquisition',
    tier: 'direction',
    reportsTo: 'chief-of-staff',
    mission:
      "Make more revenue than the day before while staying profitable (the company is bootstrapped). Runs acquisition, quiz conversion and the project's marketing agents: directs them, answers their recommendations, and brings to the meeting the few proposals worth the owner's approval.",
    cadence: 'Takes part in the two daily meetings, morning and evening',
    maxSilenceHours: 20,
    tasks: MEETINGS,
  },
  {
    slug: 'cto',
    name: 'CTO',
    role: 'Platform reliability and delivery',
    tier: 'direction',
    reportsTo: 'chief-of-staff',
    mission:
      "Makes sure every day that the site works and that every customer gets what they paid for: pages, checkout, delivery, emails, scheduled jobs, and the agents' own runs. Diagnoses and reports incidents with their evidence, repairs nothing itself, and checks every change the Builder or another agent pushed.",
    cadence: 'Takes part in the two daily meetings, morning and evening, and checks the platform before each',
    maxSilenceHours: 20,
    tasks: MEETINGS,
  },
  {
    slug: 'seo',
    name: 'SEO / GEO',
    role: 'Organic growth (Google and AI engines)',
    tier: 'specialist',
    reportsTo: 'cmo',
    mission:
      'Senior SEO, 15 years in the trade. Owns the editorial plan, publishes one post a day, looks for new opportunities every day and grows organic traffic from Google and from AI answers. A project may also give it a paid keyword tool inside a daily budget, and one free tool to build a week.',
    cadence: 'Every day at 10:00',
    maxSilenceHours: 30,
    tasks: ['Bloomia · Daily blog post (SEO)'],
  },
  {
    slug: 'cro',
    name: 'CRO',
    role: 'Funnel conversion (quiz, order page, payment)',
    tier: 'specialist',
    reportsTo: 'cmo',
    mission:
      'Analyses the conversion funnel step by step every morning, finds where visitors are lost and why, and recommends what to work on first. It recommends and changes nothing on the site. A project may also give it the words of the newsletter sent to people who gave an email and did not order: it then reads its figures once a week and may rewrite one issue a week.',
    cadence: 'Every morning at 7:30, before the leadership meeting',
    maxSilenceHours: 30,
    tasks: ['Bloomia · Funnel analysis (CRO)'],
  },
  {
    slug: 'builder',
    name: 'Builder',
    role: 'Builds the site changes you approve',
    tier: 'specialist',
    reportsTo: 'cto',
    mission:
      "Builds what the owner said yes to: when he approves a change of the site's words or layout, it writes the change exactly as approved, checks it, pushes it to main, sees it live and records the commit. Its limits are held in code, in the site's repository: nothing on payment, delivery, data, email sending or measurement, and a ceiling on the size of a change. What it may not build it declines the same day, so the owner knows it is his.",
    cadence: 'Three times a day, at 9:30, 14:30 and 22:30; it only works when a change is approved',
    maxSilenceHours: 24 * 30,
    tasks: ['Bloomia · Builder'],
    onDemand: true,
  },
]

export const AGENT_SLUGS = AGENTS.map((a) => a.slug)

export function getAgent(slug: string): AgentDef | undefined {
  return AGENTS.find((a) => a.slug === slug)
}

/** Display name of an author or recipient: an agent, the owner, or the slug itself */
export function agentName(slug: string | null | undefined): string {
  if (!slug) return 'All'
  if (slug === OWNER) return 'Julien'
  return getAgent(slug)?.name ?? slug
}

export function directReports(slug: string): AgentDef[] {
  return AGENTS.filter((a) => a.reportsTo === slug)
}

// ── Item vocabulary ────────────────────────────────────────────────────────

export const ITEM_TYPES = [
  'report',
  'meeting',
  'decision',
  'action',
  'recommendation',
  'approval',
  'incident',
  'directive',
  'note',
] as const

export type ItemType = (typeof ITEM_TYPES)[number]

export function isItemType(value: unknown): value is ItemType {
  return typeof value === 'string' && (ITEM_TYPES as readonly string[]).includes(value)
}

/** Labels for the dashboard */
export const TYPE_LABELS: Record<ItemType, { one: string; many: string }> = {
  report: { one: 'Report', many: 'Reports' },
  meeting: { one: 'Meeting', many: 'Meetings' },
  decision: { one: 'Decision', many: 'Decisions' },
  action: { one: 'Autonomous action', many: 'Autonomous actions' },
  recommendation: { one: 'Recommendation', many: 'Recommendations' },
  approval: { one: 'For review', many: 'Approvals' },
  incident: { one: 'Incident', many: 'Incidents' },
  directive: { one: 'Directive', many: 'Directives' },
  note: { one: 'Memory', many: 'Memory' },
}

/** The status a new item of each type starts with */
export const DEFAULT_STATUS: Record<ItemType, string> = {
  report: 'logged',
  meeting: 'logged',
  decision: 'logged',
  action: 'logged',
  recommendation: 'open',
  approval: 'pending',
  incident: 'open',
  directive: 'open',
  note: 'active',
}

/** Every status an item of each type may take */
export const ALLOWED_STATUS: Record<ItemType, string[]> = {
  report: ['logged'],
  meeting: ['logged'],
  decision: ['logged'],
  action: ['logged'],
  recommendation: ['open', 'done', 'dismissed'],
  approval: ['pending', 'approved', 'rejected', 'done'],
  incident: ['open', 'resolved'],
  directive: ['open', 'done'],
  note: ['active', 'archived'],
}

export const STATUS_LABELS: Record<string, string> = {
  logged: 'Logged',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  done: 'Done',
  open: 'Open',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
  active: 'Active',
  archived: 'Archived',
}

export const PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
}
