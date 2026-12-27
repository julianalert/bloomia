#!/usr/bin/env node
// From quizOS's site kit (kit/site/social/scripts/slides.mjs). Change it there, then `npm run kit -- sync`: this copy is replaced.
/**
 * Draws a picture slideshow: a TikTok photo post and an Instagram carousel.
 *
 *   node scripts/slides.mjs <id> [--check]
 *
 * Reads reels/<id>/slides.json:
 *   {
 *     "id": "<id>",
 *     "series": "<Company> · <the series>",
 *     "slides": [
 *       { "type": "cover", "image": "work/<id>/cover.png", "kicker": "Night routine", "title": "The *title*, in ten words at most", "sub": "Save it for tonight" },
 *       { "type": "step", "image": "work/<id>/water.png", "chip": "8:00 pm", "title": "Water bowl up", "text": "One line of how or why." },
 *       { "type": "page", "kicker": "The whole night", "title": "Screenshot this", "rows": [{ "chip": "8:00 pm", "text": "Water bowl up" }], "foot": "Screenshot this" },
 *       { "type": "end", "image": "work/<id>/cover.png", "title": "The bridge to the quiz, with *one* word coloured", "button": "Free quiz · link in bio" }
 *     ]
 *   }
 * Checks it (the words the company never says, in rules.json, a text too long to read on a phone, a missing
 * picture), then writes to out/<id>/slides/:
 *   tall-01.jpg ...   1080 x 1920, for TikTok (nothing that matters under the app's buttons)
 *   feed-01.jpg ...   1080 x 1350, for Instagram
 *   sheet.jpg         every tall slide side by side, to judge the set at a glance
 * --check stops after the check.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { wordsBanned } from './check.mjs'
import { args, die, ffmpeg, PUBLIC, readJson, reelPaths, ROOT, writeJson } from './lib.mjs'

const { positional, has } = args()
const id = positional[0]
const paths = reelPaths(id)
const file = join(paths.dir, 'slides.json')
if (!existsSync(file)) die(`reels/${id}/slides.json does not exist`)
const deck = readJson(file)

// ----- the check -----
const errors = []
const warnings = []
const words = (text) => String(text ?? '').replace(/\*/g, '').split(/\s+/).filter(Boolean).length
const LIMITS = { cover: { title: 10, sub: 8 }, step: { title: 8, text: 24 }, page: { title: 8, row: 12 }, end: { title: 12, sub: 22 } }
const slides = Array.isArray(deck.slides) ? deck.slides : []
if (deck.id !== id) errors.push(`slides.json says "id": "${deck.id}" but the folder is ${id}`)
if (slides.length < 4 || slides.length > 10) errors.push(`${slides.length} slides: make 4 to 10 (6 to 8 is the usual set)`)
if (slides[0]?.type !== 'cover') errors.push('the first slide must be a "cover": a full picture and the title')
if (!['end', 'page'].includes(slides[slides.length - 1]?.type)) errors.push('the last slide must be an "end" (what to do next) or the "page" to screenshot')
slides.forEach((slide, i) => {
  const where = `slide ${i + 1} (${slide.type})`
  if (!LIMITS[slide.type]) return errors.push(`${where}: unknown type`)
  const texts = [slide.kicker, slide.title, slide.sub, slide.text, slide.chip, slide.foot, slide.button, ...(slide.rows ?? []).flatMap((r) => [r.chip, r.text])].filter((t) => typeof t === 'string')
  for (const t of texts) for (const bad of wordsBanned(t)) errors.push(`${where}: "${t}" uses ${bad}`)
  if (!slide.title) errors.push(`${where}: no title`)
  const limit = LIMITS[slide.type]
  if (words(slide.title) > limit.title) errors.push(`${where}: the title is ${words(slide.title)} words, ${limit.title} at most`)
  if (limit.sub && words(slide.sub) > limit.sub) errors.push(`${where}: the line under the title is ${words(slide.sub)} words, ${limit.sub} at most`)
  if (limit.text && words(slide.text) > limit.text) errors.push(`${where}: the text is ${words(slide.text)} words, ${limit.text} at most (it is read on a phone, in two seconds)`)
  if (slide.type === 'page') {
    if (!Array.isArray(slide.rows) || slide.rows.length < 3 || slide.rows.length > 8) errors.push(`${where}: 3 to 8 rows`)
    for (const row of slide.rows ?? []) if (words(row.text) > limit.row) errors.push(`${where}: the row "${row.text}" is ${words(row.text)} words, ${limit.row} at most`)
  }
  if (['cover', 'step'].includes(slide.type) && !slide.image) errors.push(`${where}: no picture`)
  if (slide.image && !existsSync(join(PUBLIC, slide.image))) errors.push(`${where}: ${slide.image} is not in public/`)
})
if (!slides.some((s) => s.type === 'page')) warnings.push('no "page" slide: the whole routine on one slide is what gets saved')
const pictures = new Set(slides.map((s) => s.image).filter(Boolean))
if (pictures.size < Math.min(4, slides.filter((s) => s.type === 'step').length)) warnings.push('the same picture comes back on several slides: a new picture each time keeps people swiping')

console.log(`\nSlideshow ${id}: ${slides.length} slides`)
slides.forEach((slide, i) => console.log(`${String(i + 1).padStart(2)}  ${slide.type.padEnd(5)}  ${String(slide.title ?? '').replace(/\*/g, '')}`))
for (const w of warnings) console.log(`Warning: ${w}`)
for (const e of errors) console.log(`ERROR: ${e}`)
if (errors.length) {
  console.log(`\n${errors.length} error(s): nothing is drawn until they are gone.`)
  process.exit(1)
}
if (has('check')) process.exit(0)

// ----- the pictures -----
const out = join(paths.out, 'slides')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const propsFile = join(paths.out, 'slides.props.json')
writeJson(propsFile, { id, series: deck.series ?? null, slides })

function draw(composition, prefix) {
  const tmp = join(paths.out, `slides-${prefix}-frames`)
  const argv = ['remotion', 'render', 'src/index.ts', composition, tmp, '--sequence', '--image-format=jpeg', '--jpeg-quality=92', `--props=${propsFile}`, '--log=error']
  rmSync(tmp, { recursive: true, force: true })
  let done = spawnSync('npx', argv, { cwd: ROOT, stdio: 'inherit' })
  if (done.status !== 0) {
    const chrome = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p))
    if (chrome) done = spawnSync('npx', [...argv, `--browser-executable=${chrome}`, '--chrome-mode=chrome-for-testing'], { cwd: ROOT, stdio: 'inherit' })
  }
  if (done.status !== 0) die(`the ${prefix} slides could not be drawn (see the lines above)`)
  const frames = readdirSync(tmp).filter((f) => /\.jpe?g$/.test(f)).sort()
  if (frames.length !== slides.length) die(`${frames.length} pictures came out for ${slides.length} slides`)
  frames.forEach((f, i) => renameSync(join(tmp, f), join(out, `${prefix}-${String(i + 1).padStart(2, '0')}.jpg`)))
  rmSync(tmp, { recursive: true, force: true })
}
console.log('\nDrawing the tall slides (TikTok)...')
draw('Slides', 'tall')
console.log('Drawing the feed slides (Instagram)...')
draw('SlidesFeed', 'feed')

const cols = Math.min(5, slides.length)
const rows = Math.ceil(slides.length / cols)
ffmpeg(['-y', '-loglevel', 'error', '-framerate', '1', '-i', join(out, 'tall-%02d.jpg'), '-vf', `scale=324:576,tile=${cols}x${rows}:padding=8:color=white`, '-frames:v', '1', '-q:v', '3', join(out, 'sheet.jpg')], { allowFail: true })

console.log(`\nDone: out/${id}/slides/  ${slides.length} tall (1080 x 1920) and ${slides.length} feed (1080 x 1350) pictures`)
console.log(`Now look at out/${id}/slides/sheet.jpg, then at each slide at full size, before anything else.`)
