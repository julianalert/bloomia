// From quizOS's site kit (kit/site/lib/system/builds.ts). Change it there, then `npm run kit -- sync`: this copy is replaced.
// The Builder's queue: the changes to the site that the owner said yes to, and what
// became of each. A change enters the queue when the owner approves an approval, or
// writes a directive to the Builder; it leaves it when the Builder marks it built
// (which closes the item), declines it (the owner then builds it himself), or says it
// is not a change to the site at all. The mark is kept on the item itself, under
// `data.build`, so the dashboard and every agent read the same thing.
// Server only: used by the agents' commands (lib/system/commands.ts) and the dashboard.
import { OWNER } from './agents'
import { getItem, listItems, mergeItemData, setItemStatus, type SystemItem } from './store'

/** A mistake in what the agent asked: shown to it as is */
export class BuildError extends Error {}

export const BUILDER = 'builder'

/** After this many failed tries the site stops offering the change to the Builder */
export const MAX_BUILD_TRIES = 3

/** The longest the Builder is ever away: its runs are at 9:30, 14:30 and 22:30 (Europe/Lisbon) */
export const BUILDER_LONGEST_GAP_HOURS = 11

export type BuildState = 'built' | 'declined' | 'skip' | 'failed'

export interface BuildMark {
  state: BuildState
  /** When the mark was written (ISO) */
  at: string
  /** The commit on main, when built */
  commit?: string
  /** Why it was declined or what failed; what was checked, when built */
  note?: string
  /** Failed tries so far */
  tries?: number
}

const STATES: BuildState[] = ['built', 'declined', 'skip', 'failed']

export function buildMark(item: Pick<SystemItem, 'data'>): BuildMark | null {
  const raw = item.data?.build
  if (!raw || typeof raw !== 'object') return null
  const mark = raw as Record<string, unknown>
  if (typeof mark.state !== 'string' || !STATES.includes(mark.state as BuildState)) return null
  return {
    state: mark.state as BuildState,
    at: typeof mark.at === 'string' ? mark.at : '',
    commit: typeof mark.commit === 'string' ? mark.commit : undefined,
    note: typeof mark.note === 'string' ? mark.note : undefined,
    tries: typeof mark.tries === 'number' ? mark.tries : undefined,
  }
}

/** An item the Builder may be asked to build: an approved approval, or an open directive the owner wrote to it */
function isBuildOrder(item: SystemItem): boolean {
  if (item.type === 'approval') return item.status === 'approved'
  return item.type === 'directive' && item.agent === OWNER && item.to_agent === BUILDER && item.status === 'open'
}

/** When the owner said yes: his decision on an approval, the directive's own date */
function orderedAt(item: SystemItem): string {
  return item.type === 'approval' ? (item.decided_at ?? item.updated_at) : item.created_at
}

function hoursSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000))
}

function day(iso: string): string {
  return iso ? `${iso.slice(0, 16).replace('T', ' ')} UTC` : 'no date'
}

function orderLine(item: SystemItem): string {
  const mark = buildMark(item)
  const waited = hoursSince(orderedAt(item))
  const priority = item.priority !== 'normal' ? ` [${item.priority}]` : ''
  const what = item.type === 'approval' ? `approval by ${item.agent}, approved ${day(orderedAt(item))}` : `owner's directive, written ${day(orderedAt(item))}`
  const lines = [`- **${item.title}**${priority} (${what}, waiting ${waited} h, id ${item.id})`]
  if (item.summary) lines.push(`  ${item.summary}`)
  if (item.owner_note) lines.push(`  Owner's note: ${item.owner_note}`)
  if (mark?.state === 'failed') lines.push(`  Tried ${mark.tries ?? 1} time(s) of ${MAX_BUILD_TRIES}; last failure (${day(mark.at)}): ${mark.note ?? 'no note'}`)
  if (mark?.state === 'declined') lines.push(`  Builder's note (${day(mark.at)}): ${mark.note ?? 'no note'}`)
  if (!mark && waited > BUILDER_LONGEST_GAP_HOURS + 3) {
    lines.push(`  LATE: the Builder is never away more than ${BUILDER_LONGEST_GAP_HOURS} h. Its scheduled task did not run, or stopped before this.`)
  }
  return lines.join('\n')
}

export interface BuildQueue {
  /** Not handled yet, or failed and worth another try: oldest first */
  toBuild: SystemItem[]
  /** The Builder said no: the owner builds these himself */
  declined: SystemItem[]
  /** Built and closed in the last 7 days */
  built: SystemItem[]
}

export async function buildQueue(): Promise<BuildQueue> {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const [approved, directives, closed] = await Promise.all([
    listItems({ types: ['approval'], statuses: ['approved'], limit: 60 }),
    listItems({ types: ['directive'], agent: OWNER, to: BUILDER, statuses: ['open'], limit: 30 }),
    listItems({ types: ['approval', 'directive'], statuses: ['done'], updatedSince: weekAgo, limit: 60 }),
  ])
  const orders = [...approved, ...directives].sort((a, b) => orderedAt(a).localeCompare(orderedAt(b)))
  return {
    toBuild: orders.filter((item) => {
      const state = buildMark(item)?.state
      return !state || state === 'failed'
    }),
    declined: orders.filter((item) => buildMark(item)?.state === 'declined'),
    built: closed.filter((item) => buildMark(item)?.state === 'built'),
  }
}

export async function buildsMarkdown(): Promise<string> {
  const queue = await buildQueue()
  const out: string[] = []

  if (queue.toBuild.length === 0) {
    out.push('Nothing to build.')
  } else {
    out.push(`## To build (${queue.toBuild.length}), oldest first`)
    out.push('')
    out.push(queue.toBuild.map(orderLine).join('\n'))
    out.push('')
    out.push('Each one is the owner\'s yes to what its own text says, and to nothing else: read it in full with `show <id>` before deciding anything.')
  }

  if (queue.declined.length) {
    out.push('')
    out.push(`## Declined by the Builder, still approved (${queue.declined.length}): the owner has these built himself`)
    out.push('')
    out.push(queue.declined.map(orderLine).join('\n'))
  }

  if (queue.built.length) {
    out.push('')
    out.push(`## Built in the last 7 days (${queue.built.length})`)
    out.push('')
    out.push(
      queue.built
        .map((item) => {
          const mark = buildMark(item)
          return `- **${item.title}** (commit ${mark?.commit?.slice(0, 7) ?? 'unknown'}, ${day(mark?.at ?? '')}, id ${item.id})${mark?.note ? `\n  ${mark.note}` : ''}`
        })
        .join('\n'),
    )
  }

  return out.join('\n')
}

function option(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`)
  const value = i >= 0 ? args[i + 1] : undefined
  return value && !value.startsWith('--') ? value : undefined
}

/**
 * `build-mark <id> <built|declined|skip|failed> [--commit <sha>] [--note "…"]`: the Builder
 * records what it did with a change. Returns the line the agent reads.
 */
export async function markBuild(args: string[]): Promise<string> {
  const [id, state] = args
  const usage = 'usage: build-mark <id> <built|declined|skip|failed> [--commit <sha>] [--note "…"]'
  if (!id || !state) throw new BuildError(usage)
  if (!STATES.includes(state as BuildState)) throw new BuildError(`"${state}" is not a state. ${usage}`)

  const item = await getItem(id)
  if (!item) throw new BuildError(`no item with id ${id}`)
  if (!isBuildOrder(item)) {
    throw new BuildError(
      `item ${id} is ${item.type === 'approval' ? 'an approval' : `a ${item.type}`} with status "${item.status}": only an approval the owner approved, or an open directive he wrote to the Builder, can be marked`,
    )
  }

  const before = buildMark(item)
  if (before?.state === 'declined') throw new BuildError(`item ${id} was declined on ${day(before.at)}: the owner has it built himself, it is no longer the Builder's`)

  const commit = option(args, 'commit')
  const note = option(args, 'note')?.trim().slice(0, 600)
  const at = new Date().toISOString()

  if (state === 'built') {
    if (!commit || !/^[0-9a-f]{7,40}$/.test(commit)) throw new BuildError('built needs --commit <sha>: the commit on main that holds the change (7 to 40 hex characters)')
    await mergeItemData(id, { build: { state, at, commit, ...(note ? { note } : {}) } })
    await setItemStatus(id, 'done')
    return `${item.type} ${id} is built (commit ${commit.slice(0, 7)}) and now done  ${item.title}`
  }

  if (!note) throw new BuildError(`${state} needs --note "…": one or two sentences that stand alone, the owner reads them`)

  if (state === 'failed') {
    const tries = (before?.state === 'failed' ? (before.tries ?? 1) : 0) + 1
    if (tries >= MAX_BUILD_TRIES) {
      await mergeItemData(id, { build: { state: 'declined', at, tries, note: `Failed ${tries} times, the Builder stops here. Last failure: ${note}` } })
      return `${item.type} ${id} failed ${tries} times: it is now declined and leaves the queue. Say so in your report: the owner has it built himself.  ${item.title}`
    }
    await mergeItemData(id, { build: { state, at, tries, note } })
    return `${item.type} ${id}: failed try ${tries} of ${MAX_BUILD_TRIES} recorded; it stays in the queue for the next run  ${item.title}`
  }

  await mergeItemData(id, { build: { state, at, note } })
  return state === 'declined'
    ? `${item.type} ${id} is declined and leaves the queue; it stays approved, for the owner to have built  ${item.title}`
    : `${item.type} ${id} is marked as not a change to the site: it leaves the queue and nothing else changes  ${item.title}`
}

/** Which commit the live site was built from (Vercel sets these at build time) */
export function versionMarkdown(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  if (!sha) return 'Live commit: unknown (this server does not say which commit it was built from).'
  const env = process.env.VERCEL_ENV ?? 'unknown'
  return `Live commit: ${sha}\nShort: ${sha.slice(0, 7)}\nEnvironment: ${env}`
}
