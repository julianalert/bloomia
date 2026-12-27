#!/usr/bin/env node
// The Builder's limits, held in code (quizOS: projects/bloomia/agents/builder/SKILL.md, "The limits").
//
//   node scripts/system/build-guard.mjs [--base origin/main]
//
// Compares the work tree (committed or not, new files included) with the base and
// says OK, or lists every reason the change may not be pushed by an agent. It exits
// with 1 on a refusal. Plain Node, nothing to install.
//
// What it holds:
//   - where a change may be: the public pages and their style files (the home page, the
//     assessment, the order page, the confirmation page, the privacy page), the shared
//     components, the images under public/, and lib/quiz.ts for the words of the
//     assessment (the Builder checks itself that it changed words only);
//   - what stays out of an agent's reach whatever was approved: every server route,
//     payment, the database, measurement, what writes and delivers what a woman paid
//     for, the prices, every email, the buyer's private pages, the agents' own system,
//     the blog (the SEO agent's), configuration and dependencies;
//   - how big it may be;
//   - a few things no approved change of words or layout needs.
//
// This file is itself out of the Builder's reach (scripts/ is not in ALLOWED).
// Changing a limit is the owner's decision.
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync } from 'node:fs'

export const MAX_FILES = 8
export const MAX_LINES = 200

// A path ending in "/" is a folder and everything under it; any other is that one file
const ALLOWED = [
  'app/page.tsx',
  'app/home.css',
  'app/globals.css',
  'app/assessment/',
  'app/order/',
  'app/success/',
  'app/privacy/',
  'components/',
  'public/',
  // The assessment's 13 screens: its words only (a title, a sub, an option's label). The
  // guard cannot tell a word from a stored value: the Builder's skill says how it checks.
  'lib/quiz.ts',
]

const PROTECTED = [
  // Every server route: the Stripe webhook, the scheduled jobs, tracking, the agents' door
  'app/api/',
  // The agents' own system
  'lib/system/',
  // Payment, data and measurement: a mistake here loses money or blinds the funnel
  'lib/stripe.ts',
  'lib/supabase.ts',
  'lib/track.ts',
  'lib/meta-pixel.ts',
  'components/meta-pixel.tsx',
  'components/attribution.tsx',
  // What writes and delivers what a woman paid for
  'lib/generateProtocol.ts',
  'lib/buildProtocolPrompt.ts',
  'lib/deliverProtocol.ts',
  'lib/renderProtocol.ts',
  'lib/programContent.ts',
  'lib/sleepWindow.ts',
  'lib/extras.ts',
  // The prices
  'lib/offers.ts',
  // Every email
  'lib/leadEmails.ts',
  'lib/newsletter.ts',
  'lib/buyerSequence.ts',
  'lib/buyerEmail.ts',
  // The buyer's private pages
  'app/protocol/',
  'app/program/',
  'app/extras/',
  // The database, the scripts (this one included), the social pipeline
  'supabase/',
  'scripts/',
  'social/',
  // The blog is the SEO agent's, and so is its machinery
  'content/blog/',
  'public/blog/',
  'app/blog/',
  // Configuration and dependencies
  'vercel.json',
  'next.config.mjs',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
]

// The only binary files an agent may add or replace: an image under public/. Not a font
// (public/type/), not an audio of the audio pack (public/audio/, which a buyer paid for).
const IMAGE = /^public\/(?!type\/|audio\/).+\.(png|jpe?g|webp|avif|gif|ico)$/i

// Things an approved change of words or layout never needs. Checked on added lines only.
const FORBIDDEN_IN_ADDED_LINES = [
  [/process\.env/, 'reads an environment variable'],
  [/dangerouslySetInnerHTML/, 'injects raw HTML'],
  [/<script\b/i, 'adds a script tag'],
  [/\beval\s*\(|new\s+Function\s*\(/, 'evaluates code from text'],
  [/child_process|node:fs|from ['"]fs['"]/, 'reaches for the file system or a process'],
  [/['"]use server['"]/, 'adds a server action'],
]

// A new address outside the site is a decision of its own (a link, a tracker, a call to someone else's server)
const OWN_HOSTS = /^(www\.)?getbloomia\.com$/
const URL_IN_LINE = /https?:\/\/([a-z0-9.-]+)/gi

const NOT_A_BINARY = 'a binary file that is not an image under public/ (a font, an audio, anything else): not something an agent adds or replaces'

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function under(path, prefixes) {
  return prefixes.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p))
}

function main() {
  const baseAt = process.argv.indexOf('--base')
  const base = baseAt >= 0 ? process.argv[baseAt + 1] : 'origin/main'
  if (!base) fail(['--base needs a ref'])
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`)
  } catch {
    fail([`the base "${base}" does not exist here: run git fetch origin main first`])
  }

  const refusals = []
  /** path -> { status, added, removed, untracked?, binary? } */
  const files = new Map()

  // Tracked files: everything that differs from the base, committed or not
  for (const line of git('diff', '--no-renames', '--name-status', base).split('\n').filter(Boolean)) {
    const [status, path] = line.split('\t')
    files.set(path, { status, added: 0, removed: 0 })
    if (status === 'D') refusals.push(`${path}: deletes a file`)
    else if (status !== 'M' && status !== 'A') refusals.push(`${path}: change of kind "${status}" (only edits and new files)`)
  }
  for (const line of git('diff', '--no-renames', '--numstat', base).split('\n').filter(Boolean)) {
    const [added, removed, path] = line.split('\t')
    const file = files.get(path)
    if (!file) continue
    if (added === '-' || removed === '-') {
      file.binary = true
      if (!IMAGE.test(path)) refusals.push(`${path}: ${NOT_A_BINARY}`)
    } else Object.assign(file, { added: Number(added), removed: Number(removed) })
  }

  // New files not yet known to git
  for (const path of git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)) {
    if (lstatSync(path).isSymbolicLink()) {
      refusals.push(`${path}: a symbolic link`)
      continue
    }
    const text = readFileSync(path)
    if (text.includes(0)) {
      files.set(path, { status: 'A', added: 0, removed: 0, untracked: true, binary: true })
      if (!IMAGE.test(path)) refusals.push(`${path}: ${NOT_A_BINARY}`)
      continue
    }
    files.set(path, { status: 'A', added: text.toString('utf8').split('\n').length, removed: 0, untracked: true })
  }

  if (files.size === 0) {
    console.log(`Nothing differs from ${base}: there is no change to check.`)
    process.exit(0)
  }

  for (const [path, file] of files) {
    // Protected first: it is the answer that never changes, whatever ALLOWED becomes
    if (under(path, PROTECTED)) refusals.push(`${path}: protected (a server route, payment, data, measurement, what a woman paid for, the prices, an email, a buyer's private page, the agents' system, the blog, or configuration)`)
    else if (!under(path, ALLOWED)) refusals.push(`${path}: outside where a change may be (the public pages and their style files, components/, the images under public/, and the words of lib/quiz.ts)`)
    if (existsSync(path) && lstatSync(path).isSymbolicLink()) refusals.push(`${path}: a symbolic link`)
    if (file.status === 'A' && /^app\/(.*\/)?(route|layout)\.(ts|tsx|js)$/.test(path)) refusals.push(`${path}: a new route or layout`)
    if (file.status === 'A' && /^app\/(.*\/)?page\.(ts|tsx|js|mdx)$/.test(path)) refusals.push(`${path}: a new page (a new address on the site is built in a session of the owner's)`)
  }

  // Added lines, file by file
  for (const [path, file] of files) {
    if (file.status === 'D' || file.binary) continue
    const added = file.untracked
      ? readFileSync(path, 'utf8').split('\n')
      : git('diff', '--no-renames', '--unified=0', base, '--', path)
          .split('\n')
          .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
          .map((l) => l.slice(1))
    const removedText = file.untracked ? '' : git('diff', '--no-renames', '--unified=0', base, '--', path)
        .split('\n')
        .filter((l) => l.startsWith('-') && !l.startsWith('---'))
        .join('\n')
    for (const line of added) {
      for (const [pattern, why] of FORBIDDEN_IN_ADDED_LINES) {
        if (pattern.test(line)) refusals.push(`${path}: an added line ${why}: ${line.trim().slice(0, 90)}`)
      }
      for (const match of line.matchAll(URL_IN_LINE)) {
        const host = match[1].toLowerCase().replace(/\.$/, '')
        // An address the removed lines already held is not new (a line that was only reworded)
        if (!OWN_HOSTS.test(host) && !removedText.toLowerCase().includes(host)) {
          refusals.push(`${path}: an added line brings in a new outside address (${host})`)
        }
      }
    }
  }

  const lines = [...files.values()].reduce((sum, f) => sum + f.added + f.removed, 0)
  if (files.size > MAX_FILES) refusals.push(`${files.size} files changed: the limit is ${MAX_FILES}`)
  if (lines > MAX_LINES) refusals.push(`${lines} lines added or removed: the limit is ${MAX_LINES}`)

  if (refusals.length) fail(refusals)

  console.log(`OK: ${files.size} file(s), ${lines} line(s) added or removed, inside the Builder's limits (base ${base}).`)
  for (const [path, file] of files) console.log(`  ${file.status === 'A' ? 'new ' : 'edit'}  ${path}  ${file.binary ? '(an image)' : `+${file.added} -${file.removed}`}`)
}

function fail(refusals) {
  console.error(`REFUSED: this change may not be pushed by an agent.\n`)
  for (const r of [...new Set(refusals)]) console.error(`  - ${r}`)
  console.error(`\nDo not work around a refusal. Undo the change (git checkout -q -B main origin/main && git clean -fdq app components lib public), mark the item declined with the reason, and say so in your report: the owner has it built in a session of his own.`)
  process.exit(1)
}

main()
