/**
 * Generates a blog post's pictures with the OpenAI Images API, from the prompts in the
 * post's front matter (`hero` and `images`). Each one is saved as a 1200×800 WebP at the
 * path its `src` names (public/blog/<slug>/…). Pictures that already exist are skipped.
 * This costs money on every run that generates something: use --dry-run to read the
 * prompts first. Every picture is charged to the SEO budget of the day, the same one as
 * the keyword research: the script books the batch through the agents' command line
 * (`node scripts/sys.mjs bloomia seo pictures book <n>`, run in quizOS) before it draws
 * anything, and draws nothing when the site refuses or cannot be reached. A picture that
 * could not be drawn is given back.
 *
 * Usage:
 *   npx tsx --env-file .env.local scripts/blog/generate-images.ts <slug>
 *   … <slug> --only hero.webp               (just these files, comma-separated)
 *   … <slug> --force                        (redo even if they exist)
 *   … <slug> --dry-run                      (print the full prompts, generate nothing)
 *
 * Needs OPENAI_API_KEY (in .env.local or the environment).
 * Model: --model <id>, or OPENAI_IMAGE_MODEL, default gpt-image-2. Quality: --quality (default high).
 *
 * Where quizOS is: the agents' command line lives in the quizOS repository, not here.
 * The script looks for it in QUIZOS_DIR when that variable is set, then next to this
 * repository: ../quizos (the agent's sandbox, where both are cloned side by side), then
 * ../quizOS. quizOS identifies itself to the site with BLOOMIA_SYSTEM_AGENT_TOKEN or
 * BLOOMIA_SUPABASE_SERVICE_ROLE_KEY, read from the environment or from its own .env.local.
 *
 * Front matter shape (see content/blog/README.md):
 *   hero:   { src: /blog/<slug>/hero.webp, alt: …, prompt: …, style: scene }
 *   images: [{ src: /blog/<slug>/x.webp, alt: …, prompt: …, style: still-life }]
 * `style` picks the house style added to the prompt: the hero defaults to `scene`, the
 * others to `still-life`. A prompt describes what is in the picture, never the style and
 * never what to leave out: the house style below carries both.
 */

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { access, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import sharp from "sharp";
import { IMAGE_HEIGHT, IMAGE_STYLES, IMAGE_WIDTH, type ImageStyle } from "../../lib/blog";

const SIZE = "1536x1024";
const MAX_RETRIES = 3;
/** The project's name in quizOS: the first word of every `sys.mjs` command. */
const PROJECT = "bloomia";

// Bloomia's look: the warm paper, blush and berry of the site itself (app/globals.css).
const LOOK = [
  "A calm editorial illustration, the kind a thoughtful magazine runs beside a personal essay: flat shapes with soft edges, simple forms, little detail, a gentle paper grain. Not a photograph, not photo-realistic, not 3D, not a cartoon.",
  "Palette: warm cream paper (#fffcf8, #fff3ef) and blush (#fce7e1, #fce2e7) for the ground and the large shapes; deep berry (#a51947) and wine (#86163f) as the accents; plum brown (#371b2a) for the darkest shapes; small touches of soft peach (#f6ac78), lilac (#cfbcf0) and sage (#b0d1ad).",
  "Soft, even, warm light, as at dawn or from one lamp, with gentle shadows. A quiet, uncluttered composition with generous empty space.",
  "Wide landscape 3:2 framing with the subject well inside the frame.",
].join(" ");

const NEVER = [
  "No text of any kind: no letters, no words, no numbers, no captions, no labels, no digits on a clock, no writing on books, screens, mugs or packaging.",
  "No medical setting: no hospital, clinic, exam room, waiting room, doctor, white coat, stethoscope or medical equipment.",
  "No pills, capsules, tablets, supplement bottles, medicine packaging or syringes.",
  "Never a body shown as a problem: no close-up of a belly, waist, hips or skin, no measuring tape, no bathroom scale, no before and after, no nudity, no underwear, no swimwear.",
  "No logo, no watermark, no border, no frame.",
].join(" ");

const STYLES: Record<ImageStyle, string> = {
  scene: [
    LOOK,
    "If a person appears, she is one woman between 40 and 55, fully and ordinarily clothed (a sweater, a shirt, pajamas, a robe), in an everyday moment at home, at work or outdoors. She has a natural body and a calm, dignified presence; her face is drawn simply and is not in close-up. She is a woman living her day, never a patient.",
    NEVER,
  ].join(" "),
  "still-life": [
    LOOK,
    "A still life with no people in it: only the few everyday objects the description names, in a home, arranged simply.",
    NEVER,
  ].join(" "),
};

const argv = process.argv.slice(2);
const arg = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const flag = (name: string) => argv.includes(`--${name}`);
const VALUE_OPTIONS = ["--model", "--quality", "--only"];
const slug = argv.find((a, i) => !a.startsWith("--") && !VALUE_OPTIONS.includes(argv[i - 1] ?? ""));

const MODEL = arg("model") ?? process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2";
const QUALITY = arg("quality") ?? "high";
const ONLY = arg("only")?.split(",").map((s) => s.trim());
const FORCE = flag("force");
const DRY_RUN = flag("dry-run");
const KEY = process.env.OPENAI_API_KEY;

interface Spec {
  src: string;
  alt: string;
  prompt: string;
  style?: string;
}

const isStyle = (value: unknown): value is ImageStyle => (IMAGE_STYLES as readonly unknown[]).includes(value);
const styleOf = (s: Spec) => STYLES[isStyle(s.style) ? s.style : "scene"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const exists = (f: string) => access(f).then(() => true, () => false);

/** The folder of the quizOS clone, where the agents' command line is. Throws with the places it looked in. */
function quizosRoot(): string {
  const here = process.cwd();
  const candidates = [
    ...(process.env.QUIZOS_DIR ? [path.resolve(process.env.QUIZOS_DIR)] : []),
    path.resolve(here, "..", "quizos"),
    path.resolve(here, "..", "quizOS"),
  ];
  const found = candidates.find((dir) => existsSync(path.join(dir, "scripts", "sys.mjs")));
  if (!found) {
    throw new Error(`quizOS was not found (looked for scripts/sys.mjs in ${candidates.join(", ")}); clone it next to this repository or set QUIZOS_DIR to its folder`);
  }
  return found;
}

/** Books or gives back pictures on the day's SEO budget, through the agents' command line. Throws with the site's own words when it refuses. */
function budget(action: "book" | "release", count: number): string {
  const root = quizosRoot();
  try {
    return execFileSync("node", ["scripts/sys.mjs", PROJECT, "seo", "pictures", action, String(count)], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch (err) {
    const detail = (err as { stderr?: string }).stderr?.trim() || (err instanceof Error ? err.message : String(err));
    throw new Error(detail.replace(/^Error:\s*/, ""));
  }
}

async function generate(prompt: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, prompt, size: SIZE, quality: QUALITY, n: 1 }),
    });
    if (res.ok) {
      const body = (await res.json()) as { data: Array<{ b64_json?: string; url?: string }> };
      const item = body.data?.[0];
      if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
      if (item?.url) return Buffer.from(await (await fetch(item.url)).arrayBuffer());
      throw new Error("The response had no image");
    }
    const text = await res.text();
    if (!(res.status === 429 || res.status >= 500) || attempt >= MAX_RETRIES) {
      throw new Error(`${res.status} ${text.slice(0, 500)}`);
    }
    const wait = res.status === 429 ? 30_000 * attempt : 5_000 * attempt;
    console.log(`    retrying in ${wait / 1000}s after a ${res.status}`);
    await sleep(wait);
  }
}

async function main() {
  if (!slug) throw new Error("Usage: generate-images.ts <slug> [--only a.webp,b.webp] [--force] [--dry-run]");
  const file = path.join(process.cwd(), "content/blog/posts", `${slug}.md`);
  if (!(await exists(file))) throw new Error(`content/blog/posts/${slug}.md does not exist`);
  const { data } = matter(await readFile(file, "utf8"));

  const specs: Spec[] = [
    ...(data.hero ? [{ style: "scene", ...data.hero }] : []),
    ...((data.images ?? []) as Spec[]).map((s) => ({ style: "still-life", ...s })),
  ];
  let todo = specs.filter((s) => !ONLY || ONLY.includes(path.basename(s.src ?? "")));
  for (const s of todo) {
    if (!s.src?.startsWith(`/blog/${slug}/`) || !s.src.endsWith(".webp")) {
      throw new Error(`${s.src}: an image src must be /blog/${slug}/<name>.webp`);
    }
    if (!s.prompt) throw new Error(`${s.src}: no prompt`);
    if (!isStyle(s.style)) throw new Error(`${s.src}: style must be one of ${IMAGE_STYLES.join(", ")}`);
  }
  if (!FORCE) {
    const missing: Spec[] = [];
    for (const s of todo) if (!(await exists(path.join(process.cwd(), "public", s.src)))) missing.push(s);
    todo = missing;
  }

  console.log(`${slug}: ${specs.length} images in the post, ${todo.length} to generate (model ${MODEL}, ${QUALITY})`);
  if (todo.length === 0) return;

  if (DRY_RUN) {
    for (const s of todo) console.log(`\n${s.src}\n${s.prompt}\n${styleOf(s)}`);
    return;
  }
  if (!KEY) throw new Error("OPENAI_API_KEY is missing (add it to .env.local and run with --env-file .env.local)");

  // The budget first: nothing is drawn unless the whole batch is booked
  try {
    console.log(budget("book", todo.length));
  } catch (err) {
    throw new Error(`Not drawn, the day's SEO budget did not take ${todo.length} picture(s): ${(err as Error).message}`);
  }

  await mkdir(path.join(process.cwd(), "public/blog", slug), { recursive: true });

  const failed: string[] = [];
  await Promise.all(
    todo.map(async (s) => {
      const started = Date.now();
      try {
        const png = await generate(`${s.prompt}\n\n${styleOf(s)}`);
        await sharp(png)
          .resize({ width: IMAGE_WIDTH, height: IMAGE_HEIGHT, fit: "cover" })
          .webp({ quality: 80 })
          .toFile(path.join(process.cwd(), "public", s.src));
        console.log(`  done    ${s.src} (${Math.round((Date.now() - started) / 1000)}s)`);
      } catch (err) {
        failed.push(s.src);
        console.log(`  FAILED  ${s.src}: ${(err as Error).message}`);
      }
    }),
  );
  if (failed.length) {
    try {
      console.log(budget("release", failed.length));
    } catch (err) {
      console.log(`Could not give back ${failed.length} booked picture(s): ${(err as Error).message}`);
    }
    console.log(`\n${failed.length} failed: ${failed.join(", ")}. Run the same command again to retry them.`);
    process.exit(1);
  }
  console.log("OK");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
