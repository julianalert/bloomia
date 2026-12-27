// From quizOS's site kit (kit/site/lib/system/links-rules.ts). Change it there, then `npm run kit -- sync`: this copy is replaced.
// The Link Builder's rules and shapes that are the same for every company: the lanes, the
// states a site and an email go through, the gate and the ceilings. No imports: the site's
// links.ts enforces them, and quizOS's dashboard reads the same file to show them, so the
// two can never say different things.

/** How many emails the owner approves before the agent sends alone */
export const LINKS_GATE = 10
export const FIRST_CAP_START = 5
export const FIRST_CAP_STEP = 5
export const FIRST_CAP_MAX = 20
export const QUOTE_CAP = 3
export const MAX_FOLLOWUPS = 2
export const FOLLOWUP_GAP_DAYS = 4
export const COOLDOWN_DAYS = 90

/** How many first emails may leave in a day: it starts low and rises each week since the first one went out */
export function firstCapAfter(firstSentAt: string | null | undefined, now = Date.now()): number {
  const weeks = firstSentAt ? Math.floor((now - Date.parse(firstSentAt)) / (7 * 86_400_000)) : 0
  return Math.min(FIRST_CAP_MAX, FIRST_CAP_START + FIRST_CAP_STEP * Math.max(0, weeks))
}

/** The settings rows (the items table, type "setting") the Link Builder's desk reads and the owner's switch writes */
export const LINKS_PAUSED_SETTING = 'links_paused'
export const LINKS_MAIL_ERROR_SETTING = 'links_mail_error'
export const LINKS_INBOX_ERROR_SETTING = 'links_inbox_error'

export const LANES = ['directory', 'resource', 'broken', 'listicle', 'journalist', 'skyscraper', 'guest', 'data', 'mention'] as const
export type Lane = (typeof LANES)[number]
/** What a lane is called when the company has no word of its own for it */
export const DEFAULT_LANE_LABELS: Record<Lane, string> = {
  directory: 'Directories and profiles',
  resource: 'Resource pages',
  broken: 'Broken links',
  listicle: 'Lists and roundups',
  journalist: 'Journalist requests',
  skyscraper: 'Skyscraper',
  guest: 'Guest posts',
  data: 'Data studies',
  mention: 'Unlinked mentions',
}

export const PROSPECT_STATUSES = ['new', 'contacted', 'replied', 'won', 'lost', 'owner'] as const
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number]
export const PROSPECT_STATUS_LABELS: Record<ProspectStatus, string> = {
  new: 'To contact',
  contacted: 'Contacted',
  replied: 'Replied',
  won: 'Won',
  lost: 'Lost',
  owner: 'For you',
}

export type MessageKind = 'first' | 'followup' | 'reply' | 'quote' | 'inbound' | 'bounce'
export type MessageStatus = 'review' | 'queued' | 'sent' | 'failed' | 'cancelled' | 'received' | 'handled'

export interface Prospect {
  id: string
  domain: string
  site_name: string | null
  lane: Lane
  page_url: string | null
  target_url: string | null
  contact_name: string | null
  contact_email: string | null
  contact_source: string | null
  why: string | null
  authority: number | null
  status: ProspectStatus
  owner_task: string | null
  notes: string | null
  last_contact_at: string | null
  created_at: string
  updated_at: string
}

export interface LinkMessage {
  id: string
  prospect_id: string
  direction: 'out' | 'in'
  kind: MessageKind
  from_email: string | null
  to_email: string | null
  subject: string | null
  body: string | null
  status: MessageStatus
  message_id: string | null
  in_reply_to: string | null
  approved_at: string | null
  owner_note: string | null
  sent_at: string | null
  error: string | null
  created_at: string
}

export interface LinkWin {
  id: string
  prospect_id: string | null
  source_url: string
  source_domain: string
  target_url: string | null
  anchor: string | null
  rel: 'follow' | 'nofollow' | 'sponsored' | 'ugc' | 'mention'
  lane: string | null
  live: boolean
  status_code: number | null
  authority: number | null
  note: string | null
  first_seen: string
  last_checked: string
}

export type MessageWithProspect = LinkMessage & { prospect: Prospect | null }
