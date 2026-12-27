// Server-only: which assessments are the owner's tests and not visitors. Every figure
// the agents read (metrics, funnel, opens) leaves them out with the same rule, so a
// morning of the owner trying the site never reads as a traffic spike.
//
// What the site already keeps out, before anything reaches the database: a browser driven
// by a program (lib/track.ts, navigator.webdriver) sends no event, and /api/track drops
// crawlers, link previews and scripts by the name they give. Those never become a row.
//
// A row (one browser that opened the assessment, lib/system/metrics.ts) is a test when:
//   - it was opened with utm_source=test. The browser remembers the tag (lib/track.ts,
//     captureAttribution), so opening any page once with ?utm_source=test marks every
//     later assessment from that browser, until a link with another tag is clicked;
//   - its email is the owner's (SYSTEM_OWNER_EMAIL, or the owner_email setting) or
//     one of the test inboxes (SYSTEM_TEST_EMAILS, or the test_emails setting:
//     addresses separated by commas). The addresses never live in the code;
//   - its email is at a domain reserved for examples (example.com, *.test...),
//     where nobody receives mail;
//   - its order was "paid" $0 with a 100% discount code (read from Stripe);
//   - it has no source, no referrer and no email, and was opened within 10 minutes
//     of one of the above: someone testing reloads and reopens the assessment many
//     times, and only the run that reaches the email screen can be recognised on its own.
import { getSetting } from './store'

export const TEST_EMAILS_SETTING = 'test_emails'
const OWNER_EMAIL_SETTING = 'owner_email'

export interface TestRules {
  /** Lower-cased addresses of the owner and the test inboxes */
  emails: Set<string>
  /** Orders whose Protocol was "paid" $0 (from Stripe); empty when Stripe could not be read */
  freeOrders: Set<string>
}

function addresses(...values: (string | null | undefined)[]): string[] {
  return values
    .flatMap((value) => (value ?? '').split(/[\s,;]+/))
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.includes('@'))
}

/** The owner's address and the test inboxes. Never throws: with nothing set, the other rules still apply. */
export async function loadTestEmails(): Promise<Set<string>> {
  const found = addresses(process.env.SYSTEM_OWNER_EMAIL, process.env.SYSTEM_TEST_EMAILS)
  try {
    const [owner, tests] = await Promise.all([getSetting(OWNER_EMAIL_SETTING), getSetting(TEST_EMAILS_SETTING)])
    found.push(...addresses(owner, tests))
  } catch {
    // The agents' table is not there yet (supabase/agents.sql): the environment variables are enough
  }
  return new Set(found)
}

// RFC 2606 and RFC 6761: names kept for documentation and testing
const RESERVED_DOMAINS = /(^|\.)example\.(com|net|org)$|\.(test|example|invalid|localhost)$/

/** An address nobody can receive mail at, typed to get past the email screen */
export function isReservedAddress(email: string | null | undefined): boolean {
  const domain = email?.trim().toLowerCase().split('@')[1]
  return Boolean(domain) && RESERVED_DOMAINS.test(domain as string)
}

/** An address that is a test whatever else is known: the owner's, a test inbox, or a made-up one */
export function testAddressReason(email: string | null | undefined, emails: Set<string>): string | null {
  const address = email?.trim().toLowerCase()
  if (address && emails.has(address)) return "owner's or test inbox"
  if (isReservedAddress(address)) return 'made-up address'
  return null
}

export interface TestableRow {
  /** The browser's id */
  id: string
  /** The order this browser's answers were saved in, once there is one */
  order_id?: string | null
  created_at: string
  utm_source?: string | null
  /** True when any opening of the assessment by this browser carried utm_source=test */
  test_tag?: boolean
  referrer?: string | null
  email?: string | null
}

/** Why a row is a test on its own evidence, in a few words, or null */
function ownReason(row: TestableRow, rules: TestRules): string | null {
  if (row.test_tag || row.utm_source?.trim().toLowerCase() === 'test') return 'utm_source=test'
  const address = testAddressReason(row.email, rules.emails)
  if (address) return address
  if (row.order_id && rules.freeOrders.has(row.order_id)) return 'paid $0 with a discount code'
  return null
}

const NEAR_A_TEST_MS = 10 * 60 * 1000

/**
 * Which rows are tests, and why: browser id → reason. A row absent from the map is
 * a visitor. Pass every row of the window at once: the last rule looks at neighbours.
 */
export function findTests(rows: TestableRow[], rules: TestRules): Map<string, string> {
  const found = new Map<string, string>()
  const testTimes: number[] = []
  for (const row of rows) {
    const reason = ownReason(row, rules)
    if (!reason) continue
    found.set(row.id, reason)
    testTimes.push(new Date(row.created_at).getTime())
  }
  for (const row of rows) {
    if (found.has(row.id) || row.utm_source || row.referrer || row.email) continue
    const at = new Date(row.created_at).getTime()
    if (testTimes.some((time) => Math.abs(time - at) <= NEAR_A_TEST_MS)) {
      found.set(row.id, 'no source, within 10 minutes of a test')
    }
  }
  return found
}

/** The order of every Protocol "bought" for $0, from a list of payments */
export function freeOrderIds(payments: { amount_cents: number; kind: string; order_id: string }[]): Set<string> {
  return new Set(payments.filter((p) => p.amount_cents === 0 && p.kind === 'protocol').map((p) => p.order_id))
}
