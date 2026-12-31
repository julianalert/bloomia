# Editorial plan

The queue itself is `editorial-plan.json` (one entry per topic, in publishing order). This
file explains how it was built and the logic to keep when it changes. The SEO agent
maintains both (its skill is in the quizOS repository, `projects/bloomia/agents/seo/SKILL.md`).

## How it was built

On 2026-12-27, with the owner's DataForSEO account, United States, English. An allowance
of $3 was set for this first research; **$0.66 was spent** in 30 requests. The 30 answers
are saved in `research/` as JSON, with `research/ledger.json` listing each request and
its cost, so nothing has to be paid for twice. The script is
`scripts/system/seo-research.ts`; it refuses to go past $3 and the allowance is now
closed. Daily research is the SEO agent's, through `sys.mjs bloomia seo`, with $0.50 a day
at most, inside the agent's budget of $1.50 a day that also pays for the picture.

What was asked: keyword ideas around perimenopause and its symptoms (1 request),
long-tail suggestions for 28 seeds (perimenopause, menopause, hot flashes, night sweats,
HRT, estrogen, progesterone, waking up at 3am, and perimenopause or menopause with
anxiety, brain fog, rage, mood, insomnia, sleep, palpitations, joint pain, dizziness,
periods, the belly, an age, a doctor, a hormone test), and the volume and difficulty of
16 exact searches (1 request). About 2,460 distinct searches came back. No first page of
Google was bought for the plan: that check is made by the SEO agent on the day of each
post.

Volumes are searches a month in the US, averaged over a year. Difficulty (KD) runs from 0
to 100. Both are DataForSEO's estimates, not Google's. **In health, KD flatters**: it
counts links, and Google also weighs how far it trusts a site with a medical question. A
search at KD 0 whose first page is five hospitals is not open. The SEO agent looks at who
ranks (`seo serp`) before each post, and reorders when the plan was too hopeful. Read the
figures below as where to look first, not as a forecast of traffic.

## What the research says

1. **The head terms are closed for now.** "perimenopause symptoms" (201,000 a month,
   KD 41), "hrt in perimenopause" (60,500, KD 39), "what do hot flashes feel like" (5,400,
   KD 39). They are at the end of the plan, as pillars to write once their clusters exist.
2. **One symptom at a time is open.** "perimenopause fatigue" 5,400 at KD 0, "perimenopause
   breast pain" 5,400 at KD 0, "perimenopause itching" 4,400 at KD 0, "hip pain menopause"
   4,400 at KD 0, "perimenopause heart palpitations" 3,600 at KD 5, "dizziness
   perimenopause" 2,400 at KD 0, "perimenopause rage" 1,900 at KD 4. Twenty-eight of the 61
   topics are under KD 10.
3. **So are the plain questions.** "perimenopause test" 12,100 at KD 2, "can you get
   pregnant during perimenopause" 6,600 at KD 0, "hot flashes during period" 5,400 at
   KD 4, "night sweats before period" 3,600 at KD 4, "does progesterone cause weight gain"
   12,100 at KD 0.
4. **The hormone words are large and badly served.** "low progesterone symptoms" and "low
   estrogen symptoms" have 27,100 searches each at KD 0 and 8. Many pages that answer them
   sell a test or a cream. A page that says what is and is not established has room.
5. **The "when" questions are large at moderate difficulty.** "when does perimenopause
   start" 33,100 at KD 14, "how long does menopause last" 33,100 at KD 13, "average age for
   menopause" 18,100 at KD 11, "how long does perimenopause last" 12,100 at KD 18. They
   come in the second third of the plan, once the blog has some pages behind it.
6. **Sleep is what the product is closest to, and its searches are mixed.** "why do i keep
   waking up at 3am" (6,600, KD 25) is not a menopause search, but it is what Bloomia's
   customers describe, so it is seventh. "perimenopause insomnia" 2,900 at KD 8 and "sleep
   aids for menopause" 1,900 at KD 3 are open.
7. **Treatment questions need the most care and come late.** "hrt side effects" 12,100 at
   KD 21, "does hormone replacement therapy cause cancer" 4,400 at KD 23, "perimenopause
   supplements" 14,800 at KD 10. Each brief says what the post may and may not do.

## The logic to keep

- **Order**: a search under KD 10 with more than 1,000 searches a month, about one symptom
  or one question, comes first; then what is closest to the assessment and the Protocol
  (sleep, mood, "is it perimenopause", preparing an appointment); then the posts that
  complete a cluster; the pillars last in their cluster. Nothing above KD 35 before the
  blog has standing.
- **Rhythm**: never more than two posts of the same category in a row.
- **One page per intent**: "perimenopause insomnia" and "menopause insomnia" are one post;
  ages 35 to 38 are one post; "hrt pros and cons" carries "benefits of hrt". The second
  wording is a secondary keyword, not a second page.
- **Clusters and their pillars**: the symptom posts lead to "Perimenopause symptoms"
  (61); the option posts to "Perimenopause treatment" (55); the word posts to "What is
  perimenopause" (53) and "The stages of menopause" (41); the aches to "Joint pain in
  perimenopause" (36).
- **Every brief carries its caution.** Where a topic could do harm (the heart, bleeding,
  depression, cancer, supplements, hormone therapy), the brief says what the first screen
  must say and what the post never does.

## Left out, and why

| Search | Volume | KD | Why |
|---|---:|---:|---|
| frozen shoulder and menopause | 12,100 | 0 | The link is not established; the audience research lists it among claims to avoid. It comes back only if a guideline or a review supports a post that says what is and is not known. |
| how to increase progesterone naturally | 12,100 | 0 | A promise the evidence does not keep, and a search that sellers answer. |
| can men go through menopause | 9,900 | 22 | Not the woman this site is for. |
| estrogen patch side effects, and other searches for one medicine | 14,800 | 8 | One medicine by name: the blog does not advise on a prescription. |
| 7 spiritual meaning of waking up at 3am | 3,600 | 3 | Not a health question. |
| menopause specialist near me | 18,100 | 18 | A post cannot be near her. "Which doctor to see for perimenopause" (9) answers the question behind it and carries those words as secondary keywords. |

## The queue

63 topics on 2026-12-31: 5 published (1 to 5), 58 planned. Together their primary keywords are searched about 741,000 times a month.

By category: body 24, is-it-perimenopause 11, options 10, sleep 6, mood-and-mind 5, glossary 5, your-doctor 2. By difficulty: 30 under KD 10, 17 from 10 to 19, 13 from 20
to 35, 3 above 35 (the last pillars).

| # | Post | Search | Volume | KD | Category | Format |
|---:|---|---|---:|---:|---|---|
| 1 | Perimenopause Fatigue: Why You Are So Tired and What Helps | perimenopause fatigue | 5,400 | 0 | body | symptom |
| 2 | Perimenopause Rage: Why the Short Fuse, and What Helps | perimenopause rage | 1,900 | 4 | mood-and-mind | symptom |
| 3 | Is There a Test for Perimenopause? What Blood Tests Can Tell You | perimenopause test | 12,100 | 2 | is-it-perimenopause | question |
| 4 | Perimenopause Insomnia: Why You Cannot Sleep and What to Try | perimenopause insomnia | 2,900 | 8 | sleep | symptom |
| 5 | Heart Palpitations in Perimenopause: When to Get Checked | perimenopause heart palpitations | 3,600 | 5 | body | symptom |
| 6 | Can You Get Pregnant During Perimenopause? | can you get pregnant during perimenopause | 6,600 | 0 | is-it-perimenopause | question |
| 7 | Why Do I Keep Waking Up at 3am? What Is Going On and What Helps | why do i keep waking up at 3am | 6,600 | 25 | sleep | question |
| 8 | Dizziness in Perimenopause: Causes, What Helps, When to Get Checked | dizziness perimenopause | 2,400 | 0 | body | symptom |
| 9 | Hot Flashes During Your Period: Is It Perimenopause? | hot flashes during period | 5,400 | 4 | body | question |
| 10 | Night Sweats Before Your Period: Is It Perimenopause? | night sweats before period | 3,600 | 4 | sleep | question |
| 11 | Breast Pain in Perimenopause: Why It Happens and What Eases It | perimenopause breast pain | 5,400 | 0 | body | symptom |
| 12 | Perimenopause Anxiety: Why It Can Start Now, and What Helps | perimenopause anxiety | 2,400 | 15 | mood-and-mind | symptom |
| 13 | Which Doctor to See for Perimenopause, and How to Find One Who Listens | perimenopause doctor | 880 | 1 | your-doctor | how-to |
| 14 | Itchy Skin in Perimenopause: Causes and What Calms It | perimenopause itching | 4,400 | 0 | body | symptom |
| 15 | Low Progesterone Symptoms: What They Are and What They Are Not | low progesterone symptoms | 27,100 | 0 | glossary | question |
| 16 | Can Perimenopause Cause Nausea? | can perimenopause cause nausea | 5,400 | 0 | body | question |
| 17 | Does Progesterone Cause Weight Gain? | does progesterone cause weight gain | 12,100 | 0 | options | question |
| 18 | Perimenopause Bloating: Why It Happens and What Eases It | perimenopause bloating | 2,400 | 0 | body | symptom |
| 19 | Perimenopause Headaches and Migraines: Why They Change and What Helps | perimenopause and headaches | 3,600 | 4 | body | symptom |
| 20 | Sleep Aids for Menopause: What the Evidence Says About Each Kind | sleep aids for menopause | 1,900 | 3 | sleep | comparison |
| 21 | Dry Mouth in Menopause: Why It Happens and What Helps | dry mouth menopause | 1,600 | 0 | body | symptom |
| 22 | Hip Pain in Menopause: Why Your Hips Ache and What Helps | hip pain menopause | 4,400 | 0 | body | symptom |
| 23 | Strength Training for Menopause Belly: What It Can and Cannot Do | strength training for menopause belly | 2,400 | 5 | options | how-to |
| 24 | Perimenopause Cramps: Cramping With or Without a Period | perimenopause cramps | 1,900 | 0 | body | symptom |
| 25 | Low Estrogen Symptoms: The Signs, the Causes and What to Ask | low estrogen symptoms | 27,100 | 8 | glossary | question |
| 26 | Dry Eyes in Menopause: Why They Sting and What Helps | dry eyes menopause | 1,000 | 4 | body | symptom |
| 27 | Bleeding Between Periods in Perimenopause: What Needs Checking | bleeding between periods perimenopause | 3,600 | 8 | body | symptom |
| 28 | Perimenopause Brain Fog: Why Words Go Missing and What Helps | perimenopause brain fog | 2,400 | 14 | mood-and-mind | symptom |
| 29 | Restless Legs in Perimenopause: Why Your Legs Will Not Settle at Night | perimenopause restless legs | 390 | 0 | sleep | symptom |
| 30 | Heavy Periods in Perimenopause: What Is Normal and When to Get Help | heavy periods perimenopause | 3,600 | 6 | body | symptom |
| 31 | When Does Perimenopause Start? The Usual Age and the First Signs | when does perimenopause start | 33,100 | 14 | is-it-perimenopause | question |
| 32 | Menopause Hair Loss: Why Hair Thins and What Is Known to Help | hair loss menopause | 5,400 | 7 | body | symptom |
| 33 | Perimenopause Diet: What the Evidence Says About Eating in Your 40s | perimenopause diet | 4,400 | 9 | options | comparison |
| 34 | Low Libido in Perimenopause: Why Desire Changes and What Helps | perimenopause low libido | 720 | 13 | body | symptom |
| 35 | The Average Age for Menopause, and What Changes It | average age for menopause | 18,100 | 11 | is-it-perimenopause | question |
| 36 | Joint Pain in Perimenopause: Why Everything Aches and What Helps | perimenopause and joint pain | 3,600 | 8 | body | symptom |
| 37 | Perimenopause Supplements: What the Evidence Actually Says | perimenopause supplements | 14,800 | 10 | options | comparison |
| 38 | How Long Does Menopause Last? Symptoms Year by Year | how long does menopause last | 33,100 | 13 | is-it-perimenopause | question |
| 39 | Perimenopause at 35: Is It Possible, and What Else It Could Be | perimenopause at 35 | 880 | 16 | is-it-perimenopause | question |
| 40 | Does HRT Cause Weight Gain? What the Trials Found | does hrt cause weight gain | 8,100 | 10 | options | question |
| 41 | The Stages of Menopause: Perimenopause, Menopause, Postmenopause | stages of menopause | 5,400 | 13 | glossary | glossary |
| 42 | Menopause Night Sweats: Why They Happen and What Helps You Sleep | menopause night sweats | 1,900 | 22 | sleep | symptom |
| 43 | Premenopause vs Perimenopause: What Is the Difference? | premenopause vs perimenopause | 9,900 | 16 | glossary | question |
| 44 | Perimenopause vs Menopause: What Changes, and How It Is Worked Out | perimenopause vs menopause | 9,900 | 18 | is-it-perimenopause | question |
| 45 | How Long Does Perimenopause Last? | how long does perimenopause last | 12,100 | 18 | is-it-perimenopause | question |
| 46 | Irregular Periods in Perimenopause: What to Expect, Phase by Phase | irregular periods perimenopause | 14,800 | 12 | body | symptom |
| 47 | The 34 Symptoms of Perimenopause: The List, and Where It Comes From | what are the 34 symptoms of perimenopause | 5,400 | 18 | is-it-perimenopause | question |
| 48 | What Does Progesterone Do? A Plain Guide for Your Forties | what does progesterone do | 12,100 | 17 | glossary | glossary |
| 49 | Menopause Belly: Why Your Waist Changes and What Is in Your Control | menopause belly | 3,600 | 13 | body | symptom |
| 50 | HRT Side Effects: The Common, the Rare and What to Report | hrt side effects | 12,100 | 21 | options | question |
| 51 | Perimenopause Weight Gain: Why It Happens and What Helps | perimenopause weight gain | 5,400 | 24 | body | symptom |
| 52 | HRT Pros and Cons: What the Guidelines Say in 2027 | hrt pros and cons | 2,900 | 26 | options | comparison |
| 53 | What Is Perimenopause? A Clear Guide to the Years Before Menopause | what is perimenopause | 49,500 | 24 | is-it-perimenopause | question |
| 54 | Does HRT Cause Cancer? What the Research Shows | does hormone replacement therapy cause cancer | 4,400 | 23 | options | question |
| 55 | Perimenopause Treatment: Every Option, and What Each Is For | perimenopause treatment | 9,900 | 24 | options | comparison |
| 56 | Perimenopause Depression: The Signs, the Risk and Getting Help | perimenopause depression | 2,400 | 28 | mood-and-mind | symptom |
| 57 | Bleeding After Menopause: Why It Always Needs Checking | bleeding after menopause | 12,100 | 29 | your-doctor | question |
| 58 | Perimenopause Mood Swings: What Is Happening and What Helps | mood swings perimenopause | 1,600 | 30 | mood-and-mind | symptom |
| 59 | How Long Do Hot Flashes Last? One Flash, and the Years | how long do hot flashes last | 5,400 | 32 | body | question |
| 60 | What Causes Hot Flashes? The Body's Thermostat, Explained | what causes hot flashes | 6,600 | 32 | body | question |
| 61 | Perimenopause Symptoms: The Full Guide, by What You Are Feeling | perimenopause symptoms | 201,000 | 41 | is-it-perimenopause | question |
| 62 | What Do Hot Flashes Feel Like? How to Know if That Was One | what do hot flashes feel like | 5,400 | 39 | body | question |
| 63 | HRT in Perimenopause: Can You Start Before Your Periods Stop? | hrt in perimenopause | 60,500 | 39 | options | question |

## What changed

- 2026-12-27: the plan was built, 61 topics, none published.
- 2026-12-27 to 2026-12-31: posts 1 to 5 published (fatigue, rage, the test, insomnia, heart palpitations).
- 2026-12-30: two topics added from the research of 2026-12-29, "dry mouth menopause" (21, about 1,600 a month, KD 0) and "dry eyes menopause" (26, about 1,000, KD 4); the topics after each moved down. A review on PubMed Central supports each.
- 2026-12-30: "perimenopause doctor" (now 13) and "hot flashes during period" (now 9) swapped: the first page for the doctor search is local maps, a directory and hospital pages.
