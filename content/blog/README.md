# The blog

Posts are Markdown files. A post is published by pushing its file to `main`: every page
under /blog is built as a static page, and a file that is on `main` is live. There is no
scheduling by date, so a post that should not be read yet is not pushed yet.

Bloomia writes about health for women who are worried about theirs. Read
`STYLE-GUIDE.md` before the first post: its rules are stricter than a usual blog's, and
`scripts/blog/check.ts` refuses a post that breaks the ones a script can see.

| What | Where |
|------|-------|
| Posts | `content/blog/posts/<slug>.md` (the file name is the address: `/blog/<slug>`) |
| Pictures | `public/blog/<slug>/*.webp` (1200×800) |
| Topic queue | `content/blog/editorial-plan.json`, explained in `EDITORIAL-PLAN.md` |
| How to write | `content/blog/STYLE-GUIDE.md` |
| Paid keyword research already bought | `content/blog/research/*.json`, when there is some |
| Pages | `app/blog/` (list, post, topic pages, `/blog/rss.xml`); the posts are also in `/sitemap.xml` |
| Loading and Markdown | `lib/blog.ts` (the categories, the templates and the two standing lines are there) |
| Scripts | `scripts/blog/` (`check.ts`, `generate-images.ts`) |

## A post file

```markdown
---
title: "Waking Up at 3am in Your 40s: Why It Happens and What Helps"
seoTitle: "Waking Up at 3am in Perimenopause: Causes and What Helps"   # optional
description: "130 to 160 characters for search results and the post cards."
date: 2027-01-12
updated: 2027-02-01         # optional
category: sleep
format: symptom             # optional
keyword: waking up at 3am perimenopause
hero:
  src: /blog/<slug>/hero.webp
  alt: "What the picture shows"
  prompt: "What the image model should draw"
summary:
  - "…"
faq:
  - q: "…?"
    a: "…"
sources:
  - title: "The page's own title"
    publisher: "National Institute on Aging"
    url: "https://www.nia.nih.gov/…"
    note: "What the post takes from it"
---

Body in Markdown. `##` sections, `###` steps, tables, `> ` callouts.
```

### Every front matter field

| Field | Required | What it is |
|-------|----------|------------|
| `title` | yes | The H1 of the post and the title on the cards. 70 characters at most. |
| `seoTitle` | no | The browser and search title, when it should differ from `title`. Aim for 60 characters or fewer. The site adds " — Bloomia" itself. |
| `description` | yes | 110 to 165 characters (aim for 130 to 160). Shown in search results, on the cards and under the H1. |
| `date` | yes | `YYYY-MM-DD`, the day the post goes out. It cannot be in the future: a pushed post is live at once. |
| `updated` | no | `YYYY-MM-DD`, the day the content last changed (a fact, a figure, a source, a section). Not before `date`. Adding one link to a newer post is not an update. |
| `category` | yes | One slug of the list below. It must be the category of the topic in the plan. |
| `format` | no | The template: `symptom` (the default), `question`, `how-to`, `comparison` or `glossary`. It must be the format of the topic in the plan. |
| `keyword` | yes | The primary keyword (the plan's `primary`). |
| `hero` | yes | The one picture of the post, at the top: `src` (`/blog/<slug>/hero.webp`), `alt` (15 characters or more), `prompt`, and optionally `style` (`scene` by default, or `still-life`). It is also the picture shown when the post is shared. |
| `images` | no | Pictures placed in the body, each with `src`, `alt`, `prompt` and optionally `style` (`still-life` by default). A Bloomia post has one picture, the hero: add another only when it shows something a table cannot. |
| `summary` | yes | 2 to 5 bullets for the "In short" box under the opening. |
| `faq` | yes | 3 to 6 items, each with `q` and `a`. Shown at the end and marked up for search engines. Plain text: no links, no Markdown. |
| `sources` | yes | At least 3 (aim for 3 to 6), each with `title`, `publisher`, `url` (https) and optionally `note`. Listed under the article. Which pages count: STYLE-GUIDE.md, "Sources". |

Categories (`category`):

| Slug | Name | What goes there |
|------|------|-----------------|
| `is-it-perimenopause` | Is it perimenopause? | Age, periods, tests, stages, "am I too young", what the word means |
| `mood-and-mind` | Mood and mind | Irritability, anxiety, low mood, brain fog, not feeling like herself |
| `sleep` | Sleep | Night waking, night sweats in bed, tired days |
| `body` | Body changes | Hot flashes, cycle changes, palpitations, joints, weight, skin and hair |
| `options` | Your options | Hormone therapy, other treatments, everyday changes, supplements and their evidence |
| `your-doctor` | With your doctor | Preparing an appointment, what to ask, tests, being heard |
| `glossary` | Glossary | One term explained |

To add a category, add a line to `CATEGORIES` in `lib/blog.ts`. That is a change to the
site's code, outside the blog's folders: ask for it, do not make it in a post's commit.

### What the page adds

From one file the post page builds: the breadcrumb, the header (title, description, "By
Bloomia", date, reading time), the hero picture, the opening, the "In short" box, the
table of contents (from the `##` headings: a column on the left on wide screens, a list
under the summary on phones, when there are at least three sections), the body, the FAQ,
**one** closing block that leads to the free check (`/assessment`), then "About this
article" and the sources, and up to three related posts. It also writes the title,
description, canonical address and sharing tags, and the structured data (`Article`,
`BreadcrumbList`, and `FAQPage` when there is a FAQ).

"About this article" is printed on every post, in the same words (they are in
`lib/blog.ts`): the post is general information and not medical advice, it was written by
Bloomia from the sources listed, and it was not written or reviewed by a clinician. So a
post never repeats those lines, and never contradicts them.

In the body: a `> ` block becomes a callout, a table scrolls sideways on a phone, an
image with a title (`![alt](src "Caption")`) gets its caption, and a link to another site
opens in a new tab. How to link and cite: STYLE-GUIDE.md, "Internal links" and "Sources".

## The editorial plan

`content/blog/editorial-plan.json` is the queue of topics: one JSON array, one object per
topic. An empty plan is `[]`.

```json
[
  {
    "order": 1,
    "slug": "waking-up-at-3am-perimenopause",
    "title": "Waking Up at 3am in Your 40s: Why It Happens and What Helps",
    "category": "sleep",
    "primary": "waking up at 3am perimenopause",
    "secondary": ["why do i wake up at 3am every night", "perimenopause insomnia"],
    "volume": null,
    "kd": null,
    "brief": "Symptom post. How the waking feels, what is known about why it happens at this stage, what she can try tonight and this week, when to see a doctor. Evidence: who ranks on the day the topic was added, and what they lack.",
    "status": "planned",
    "format": "symptom"
  }
]
```

| Field | Required | What it is |
|-------|----------|------------|
| `order` | yes | A whole number from 1, unique. The next post is the `planned` topic with the lowest `order`. |
| `slug` | yes | Lowercase words joined by hyphens, unique. It becomes the file name and the address. |
| `title` | yes | The working title (70 characters at most). The post may refine it. |
| `category` | yes | One of the category slugs above. |
| `primary` | yes | The primary keyword. Two topics should not share one. |
| `secondary` | yes | An array of secondary keywords (it may be empty). |
| `volume` | yes | Monthly searches for the primary keyword in the US, or `null` when not measured. |
| `kd` | yes | Keyword difficulty from 0 to 100, or `null` when not measured. |
| `brief` | yes | What the post must cover, the angle, and the evidence that the search is winnable. |
| `status` | yes | `planned`, `published` or `dropped`. |
| `format` | no | `symptom` (the default), `question`, `how-to`, `comparison` or `glossary`. |
| `publishedOn` | when `published` | `YYYY-MM-DD`, the `date` of the post. Not set otherwise. |
| `droppedWhy` | when `dropped` | One sentence: why the topic will not be written. |

The plan and the posts must agree, and the check enforces it: a post file must be the
`slug` of a topic whose status is `published`, with the same category and format, and a
topic marked `published` must have its post file.

## Commands

```bash
npx tsx scripts/blog/check.ts                                          # check every post and the plan (also: npm run blog:check)
npx tsx scripts/blog/check.ts <slug>                                   # check one post and the plan
npx tsx --env-file .env.local scripts/blog/generate-images.ts <slug>   # draw the missing pictures (needs OPENAI_API_KEY, costs money)
```

In the agent's sandbox there is no `.env.local`: the variables are already set, so the
picture script is run without `--env-file .env.local`.

### check.ts

Run it before every push. It prints one line per finding: `x` for a problem that must be
fixed, `!` for advice. When nothing must be fixed, the last line it prints is `OK` and it
exits with 0; otherwise it exits with 1. It needs no key and no network.

It checks the front matter (every field above), that the date is real and not in the
future, that the category and format exist and match the plan, the word count and the
number of sections for the template, the table or the numbered steps the template asks
for, the summary, FAQ and sources counts, that the hero exists and is a WebP with an alt
text, that every internal link leads to a real page, post or topic, and that the plan is
well formed and agrees with the post files.

And Bloomia's own rules, as far as a script can see them:

- the words and phrases the style guide bans (cure, detox, miracle, guaranteed, "balance
  your hormones", anti-aging and the rest);
- sentences that rule a condition out for her ("it's not anxiety"), tell her what to do
  with a medicine, or tell her to start or avoid hormone therapy;
- a claimed credential or review ("medically reviewed", "our doctors", "as a nurse");
- a supplement or medicine named by its brand;
- an amount to take ("300 mg") outside a sentence that describes a study;
- at least 3 sources, each an https page; at least 3 of them from a guideline, a public
  health body, a major clinic or a study; none from a seller, a telehealth brand, a forum
  or another content site; no tracking or affiliate mark in any address;
- at least 2 of the sources linked in the body, and no link to any other site;
- a percentage or a "1 in 4" with one of the sources linked in the same paragraph or the
  one before;
- a "## When to see a doctor" section for the `symptom`, `question` and `comparison`
  templates, and at least a sentence that sends her to a clinician for the others;
- the crisis line (988) when a post touches on self-harm;
- one link to the free check (`/assessment`) in the body, exactly one;
- no mention of AI.

The advice lines (`!`) point at wording a machine cannot judge: a timeline, a promise,
"studies show" with no study named, a sentence that may read as a diagnosis, British
spelling. Read each one and fix what is really wrong.

**Passing the check does not make a post true.** It cannot open a source, tell whether a
sentence matches it, or hear the tone. That is the writer's work, every day.

### generate-images.ts

Draws the pictures named in the front matter with the OpenAI Images API and saves each
as a 1200×800 WebP at its `src`. Pictures that already exist are skipped. Each picture
costs money, so read the prompts first with `--dry-run`.

Before it draws, the script books the batch on the SEO budget of the day, the same
ceiling as the keyword research: it runs `node scripts/sys.mjs bloomia seo pictures book
<n>` in the quizOS repository. It finds quizOS in the folder named by `QUIZOS_DIR` when
that variable is set, otherwise next to this repository (`../quizos`, then `../quizOS`):
in the agent's sandbox the two are cloned side by side, so nothing has to be set. When the
site refuses the booking, or quizOS or the site cannot be reached, nothing is drawn and
the script says why. A picture that could not be drawn is given back.

Options: `--only hero.webp` for some files, `--force` to redo a picture, `--dry-run` to
print the full prompts and generate nothing, `--quality medium` for a cheaper draft,
`--model <id>`. It prints one line per picture and `OK` at the end when every picture was
written.

The script adds Bloomia's house style and everything a picture must never show: a prompt
only describes what is in the picture (STYLE-GUIDE.md, "The picture").

## Publishing a post

1. Take the `planned` topic with the lowest `order` in `editorial-plan.json`.
2. Open the sources first, then write `content/blog/posts/<slug>.md` by the style guide,
   with the template of the topic's `format`.
3. Generate the picture, and look at it.
4. In the plan, set the topic to `"status": "published"` with `"publishedOn"` equal to
   the post's `date`.
5. Run `npx tsx scripts/blog/check.ts` until it ends with `OK`, and read its advice.
6. Push the post, its picture and the plan to `main` together.

To change what comes next, change `order` in the plan. To give up a topic, set its status
to `dropped` and say why in `droppedWhy`. To take a post down, delete its file and its
pictures and set the topic back to `planned` or to `dropped`.
