// The weekly letter: one email a week to everyone who gave her email, whether she bought
// or not. The cron in app/api/newsletter decides who gets which issue; this file is the
// content plan and the letters themselves.
//
// What a letter is for: her, not us. Each one takes a single thing she is living with,
// says it the way she would say it, explains why it happens, and gives her something she
// can do this week. One quiet line about Bloomia in the P.S., and nothing else.
//
// Rules the letters keep (research/perimenopause-audience-study.md):
//   · how she feels comes first, the explanation second, the practical part third
//   · no promised result and no timeline for one
//   · never "it is not anxiety / depression / dementia": say what is known, and when to see a doctor
//   · only figures the study lists as safe to use, or long-standing clinical consensus
//   · no doses, no brands, nothing to buy
//
// The plan, one issue a week, in this order (an issue stands on its own, so a woman who
// joins in the middle misses nothing she needs):
//
//    1  "I don't feel like myself anymore"   the feeling under all the others, and that it has a cause
//    2  "Your labs are normal"               why a hormone test often says nothing in your forties
//    3  3:07 am                              the night waking, and what to do in the moment
//    4  The thing you said at dinner         the short fuse, the guilt, and the repair
//    5  The word that wouldn't come          brain fog, and the fear nobody says out loud
//    6  Ten minutes with your doctor         how to be heard, line by line
//    7  Anxious, and no idea why             new anxiety, the racing heart, when to get checked
//    8  For the person next to you           a letter she can forward to her partner
//    9  The heat                             hot flashes and night sweats: how long, and what has evidence
//   10  Hormone therapy, without the noise   what the 2002 scare left out, and the questions to ask
//   11  Same habits, different body          the waist that changed, and why eating less backfires
//   12  Before you buy another supplement    five checks, and what is worth testing instead
//   13  The mother who shouts                the voice she doesn't recognize, and how to come back from it
//   14  Who you are after this               whether it is permanent, and what women further along say
//
// Not written yet, for the weeks after: feeling flat or low (and when it is more than a
// bad week), sex and dryness, aching joints, bones and heart after menopause, telling
// your manager, friendships at this stage, your own mother's menopause.

import { SENDER, letter, link, p, TEXT } from "@/lib/leadEmails";

/** The first letter goes out this many days after she gave her email, then one every 7 days. */
export const FIRST_LETTER_DAY = 9;
export const DAYS_BETWEEN_LETTERS = 7;

/** A paragraph, or a list of short lines each led by an arrow. May contain <strong> and <em>. */
type Block = string | { list: string[] };

export interface Issue {
  number: number;
  subject: string;
  /** The grey line after the subject in her inbox */
  preheader: string;
  body: Block[];
  /** The P.S. for a woman who has not bought: one sentence, then the link to her saved order */
  ps: string;
  /** The P.S. for a buyer: one sentence, then the link to her Protocol */
  psBuyer: string;
  /** For a buyer who does not own this: the P.S. points to it instead */
  psExtra?: { item: "program" | "partner" | "audio"; text: string; label: string };
}

export const ISSUES: Issue[] = [
  {
    number: 1,
    subject: "“I don't feel like myself anymore”",
    preheader: "Nearly two out of three women at this stage say the same sentence.",
    body: [
      "There is a sentence I keep coming back to, because so many women say it in almost the same words:",
      "<em>“I don't feel like myself anymore.”</em>",
      "Not “I have hot flashes”. Not a symptom at all. More like someone quietly swapped you out. You snap faster. You cry at nothing, or you can't cry at all. The woman who used to hold everything together now stands in the kitchen wondering what she came in for.",
      "And then comes the private conclusion, the one you don't say to anyone: <em>maybe this is just who I am now.</em>",
      "Here is what I want you to have this week. In a study of about 1,300 women at this stage of life, nearly two out of three said they felt “not like myself” at least half the time.",
      "Two out of three. You are not the odd one out. You are the majority, and nobody told you.",
      "It also has a cause. In the years before periods stop, your hormones don't fade out gently. They swing, sometimes hard, from one week to the next. Those same hormones are involved in sleep, mood, memory and how you handle stress. When they swing, a lot of you swings with them.",
      "That doesn't make it small. It makes it explainable. And what can be explained can usually be worked on.",
      "<strong>One thing for this week:</strong> write down the three changes that bother you most, and roughly when each one started. Two minutes, on your phone. You will use that list more than once: with your doctor, with the person you live with, and for yourself on the days you think you are imagining it.",
      "Next week: why your tests can come back “normal” when you feel anything but.",
    ],
    ps: "Your answers are still saved. Your Protocol turns them into a plan: what may be behind this, and what to do first.",
    psBuyer: "The first section of your Protocol explains what may be behind each thing you told us about. It is worth a second read on a hard day.",
  },
  {
    number: 2,
    subject: "“Your labs are normal”",
    preheader: "Why the test said nothing, and what a doctor can use instead.",
    body: [
      "You finally bring it up. The tiredness, the short fuse, the nights. Blood is taken. A few days later the message comes: everything looks normal.",
      "You are supposed to feel relieved. Instead you feel a little crazy. <em>If nothing is wrong, why do I feel like this?</em>",
      "Here is what often goes unsaid in that appointment. In your forties, a hormone test usually cannot confirm perimenopause or rule it out. Your levels can swing from one day to the next, so a single blood draw is a photograph of something that is moving. Monday can look perfectly normal. Thursday might not have.",
      "That is why the guidance written for doctors says that from about 45, perimenopause should be recognized from your symptoms and from what your periods are doing, not from a hormone test. If you are younger, tests can be part of the picture, but a normal one still isn't the end of the conversation.",
      "Blood tests do matter. They are how your doctor checks for other things that can feel the same, like a thyroid problem or low iron. So “normal” is real information: it rules things out. It just doesn't mean nothing is happening.",
      "“You're too young” deserves the same second look. This stage commonly starts in the forties, and it can start in the late thirties, while periods are still regular.",
      "<strong>One thing for this week:</strong> start noting the first day of each period, and anything different about it: heavier, lighter, closer together, skipped. A changing cycle is something a doctor can actually use.",
      "<strong>One sentence to keep:</strong> “My tests are normal and I still don't feel like myself. Could this be perimenopause?” It is a fair question, and you are allowed to ask it.",
    ],
    ps: "Your Protocol ends with a doctor's brief built from your answers, with the tests worth asking about. Your answers are still saved.",
    psBuyer: "The Doctor's Brief at the end of your Protocol lists the tests worth asking about. Print it before your next appointment.",
  },
  {
    number: 3,
    subject: "3:07 am",
    preheader: "Why you wake, and four things to do in the moment.",
    body: [
      "You fell asleep fine. That is the cruel part.",
      "Then your eyes open, and before you look you already know it is somewhere around three.",
      "Then the mind starts. The thing you said in the meeting. Money. Your kids. Whether you can get through tomorrow on four hours. By four o'clock everything looks like a catastrophe. By breakfast it has shrunk back to its normal size, and you wonder what that was.",
      "Sleep is lighter in the second half of the night for everyone. At this stage, shifting hormones and night-time heat make it easier to surface, and once you are awake an alert mind keeps you there. It is not a lack of willpower, and it is not you being bad at sleep.",
      "What helps in the moment comes from CBT-I, the approach sleep guidelines recommend first for insomnia:",
      {
        list: [
          "<strong>Don't check the time.</strong> Knowing it is 3:07 only starts the arithmetic.",
          "<strong>If you are wide awake, get up.</strong> Another room, low light, something dull, like a book you have read before. Go back when you feel sleepy, not before.",
          "<strong>Stop trying to sleep.</strong> Trying is effort, and effort wakes you up. Resting quietly is enough.",
          "<strong>Get up at your usual time anyway.</strong> Sleeping in feels kind, and it makes the next night worse.",
        ],
      },
      "Getting out of bed will feel like giving up on the night. It is the opposite. Lying there awake is what teaches your brain that bed is the place where the worrying happens.",
      "One more thing. If you snore loudly, wake up gasping, or this has gone on for months, tell your doctor. That deserves a proper look.",
    ],
    ps: "Your Protocol has a four-step sleep plan built around how often you told us you wake. Your answers are still saved.",
    psBuyer: "The sleep plan in your Protocol puts these steps in the order to take them up.",
    psExtra: {
      item: "program",
      text: "The 8-Week Sleep Program is the full method behind this letter, taken one week at a time.",
      label: "See the sleep program",
    },
  },
  {
    number: 4,
    subject: "The thing you said at dinner",
    preheader: "The short fuse, the guilt after, and three things that help.",
    body: [
      "It was nothing. The way he chewed. A question asked twice. A wet towel on the bed.",
      "And what came out of your mouth was so much bigger than the thing itself that the room went quiet.",
      "Then the second wave, which is worse: the guilt. <em>That's not me. I'm not someone who talks like that.</em>",
      "Women describe this again and again: a sudden, guilty irritation at people they love, and a fantasy of being completely alone for a week.",
      "Here is what is going on. When your hormones swing and your sleep is short, the part of you that absorbs small annoyances runs out faster. The fuse really is shorter. You have not become a worse person. You have less buffer than you used to, and nobody can see that from the outside.",
      "Three things that help, and none of them is “stay calm”:",
      {
        list: [
          "<strong>Say it early.</strong> “I'm at the end of my rope today, and it isn't about you.” Said before the snap, it costs ten seconds.",
          "<strong>Leave the room.</strong> Not as a punishment. Two minutes somewhere else is often the whole difference.",
          "<strong>Repair afterwards.</strong> “That came out harder than I meant. I'm sorry. I'm working out what is going on with me.” A repair counts for more than a perfect record.",
        ],
      },
      "And look at your sleep before you judge your character. A broken night makes every one of these harder.",
      "If the anger frightens you, or it comes with feeling low most days, say it to a doctor in exactly those words. That is not overreacting. That is information they need.",
    ],
    ps: "Your Protocol starts with why this is happening, in plain language, before it asks anything of you. Your answers are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
    psExtra: {
      item: "partner",
      text: "If explaining all this to the person you live with feels like one job too many, we can write it for you: one page, addressed to them, from your answers.",
      label: "See the page for your partner",
    },
  },
  {
    number: 5,
    subject: "The word that wouldn't come",
    preheader: "The fear capable women don't say out loud.",
    body: [
      "Mid-sentence, in front of people. The word is right there, and then it isn't. You talk around it. Someone supplies it. You laugh.",
      "And later, alone, comes the thought you don't say to anyone.",
      "So let me say it. A lot of capable women at this stage privately wonder whether something is going wrong with their mind. They write everything down. They read an email three times before sending it. They tell no one, because saying it would make it real.",
      "Here is what is known. Losing words, losing your thread and forgetting why you walked into a room are among the most commonly reported changes of this stage, and among the least mentioned in a doctor's office. In studies that followed women for years, memory and thinking speed dipped during perimenopause and tended to recover afterwards.",
      "That is not a diagnosis, and it doesn't replace a doctor. If it is getting steadily worse, if you get lost in places you know well, or if the people close to you have noticed a real change, get it checked. But a lost word in a meeting, on its own, is one of the most ordinary things about this stage.",
      "What tends to help:",
      {
        list: [
          "<strong>Sleep first.</strong> A foggy day after a broken night is partly the night.",
          "<strong>One thing at a time.</strong> The fog is thickest when you are switching between tasks.",
          "<strong>Write it down, without shame.</strong> A list is not a sign of decline. It frees up room.",
          "<strong>Buy yourself a second.</strong> “Give me a moment, the word will come.” Said calmly, nobody remembers it but you.",
        ],
      },
      "You are not the only woman in that meeting doing this. You are just the only one who knows about yours.",
    ],
    ps: "Your Protocol explains what may be behind the fog at your stage, and which habits have the most research behind them. Your answers are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
  },
  {
    number: 6,
    subject: "Ten minutes with your doctor",
    preheader: "What to bring, and the sentence to say in the first minute.",
    body: [
      "You wait three weeks for the appointment. You get about ten minutes. You start with the tiredness, they ask about stress, and somehow you leave with “try to get more rest” and the feeling that you explained it badly.",
      "You didn't explain it badly. The format is stacked against you. In one survey of doctors in training, fewer than one in ten felt prepared to manage menopause. Many good doctors were simply never taught this.",
      "So do part of the work for them:",
      {
        list: [
          "<strong>One sheet.</strong> Your top three problems, when each one started, and what it does to your days. Not twelve symptoms. Three.",
          "<strong>Your cycle.</strong> What your periods are doing now compared with a year ago.",
          "<strong>What you have tried,</strong> and what happened.",
          "<strong>The sentence.</strong> “I think this could be perimenopause. Can we talk about that?” Say it in the first minute, not with your hand on the door.",
          "<strong>The question.</strong> “What are my options, including hormone therapy? What would you suggest for someone like me?”",
          "<strong>If you hear “it's stress” or “it's your age”:</strong> “What else could explain this, and how would we rule it out?”",
        ],
      },
      "And if you get nowhere, you are allowed to see someone else. The Menopause Society keeps a public directory of certified practitioners on menopause.org.",
      "Being prepared is not being difficult. It is the only way ten minutes is enough.",
    ],
    ps: "Your Protocol ends with exactly this sheet, written from your answers: your symptoms summarized, tests worth asking about, and questions to ask. Your answers are still saved.",
    psBuyer: "The Doctor's Brief at the end of your Protocol is this sheet, already written from your answers. Print it and take it with you.",
  },
  {
    number: 7,
    subject: "Anxious, and no idea why",
    preheader: "You were never an anxious person. Then this.",
    body: [
      "You were never an anxious person.",
      "Now your heart thuds on the freeway. Your chest tightens in the checkout line. You wake up with dread and nothing to pin it on. And at midnight you search for it, and the results don't help.",
      "Anxiety is one of the most common changes of this stage, and one of the least expected. Many women say afterwards that it is the one thing they wish someone had told them. A racing or pounding heart is common too.",
      "I am not going to tell you what yours is. Anxiety that arrives at this stage is still anxiety, and it deserves care whatever set it off. What I can tell you is that it showing up now, in a woman who was never anxious, is a known pattern. It is worth saying to your doctor in exactly these words: “This is new. It started around the same time as the changes to my sleep and my cycle.”",
      "Two things that should not wait. A racing heart should be checked, especially the first time. And chest pain, fainting or trouble breathing are never something to sit on: get help right away.",
      "For the ordinary, awful moments in between:",
      {
        list: [
          "<strong>A long breath out.</strong> In through your nose, and out more slowly than in, for a couple of minutes. It is the quickest lever you have on a body in alarm.",
          "<strong>Name it.</strong> “This is the alarm, not the danger.”",
          "<strong>Notice what feeds it.</strong> Caffeine, alcohol and short nights make it louder for a lot of women. Try a week with no caffeine after noon and see.",
          "<strong>Tell one person.</strong> Dread shrinks when it is said out loud.",
        ],
      },
      "You have not turned into a nervous person. Your alarm has got more sensitive, and that is something you can work with.",
    ],
    ps: "Your Protocol explains how this can be tied to your stage, and what to raise with your doctor so that you are heard. Your answers are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
    psExtra: {
      item: "audio",
      text: "If the nights are when it is loudest, there are two short audios made for that: a calm voice and slow breathing, nothing to learn.",
      label: "See the wind-down audio pack",
    },
  },
  {
    number: 8,
    subject: "For the person next to you (forward this one)",
    preheader: "This week's letter isn't for you.",
    body: [
      "This week's letter isn't for you. It is for the person you live with. Forward it, or leave it open on the kitchen table.",
      "<strong>To the person next to her,</strong>",
      "You have noticed. She is short with you, she isn't sleeping, she seems far away, and when you ask what is wrong she says “nothing” or “I don't know”. You have probably wondered whether it is you.",
      "It is very likely not about you. In the years before menopause, a woman's hormones don't decline smoothly. They swing. That can disturb sleep, mood, memory and patience all at once, for years, and it often starts in her early forties, while everything still looks normal from the outside. Most women are never told this is coming. Many spend a long time thinking they are losing their mind.",
      "What helps:",
      {
        list: [
          "<strong>Believe her.</strong> “That sounds really hard” does more than any solution.",
          "<strong>Don't read the short fuse as the truth</strong> about how she feels about you.",
          "<strong>Retire three phrases:</strong> “calm down”, “you're overreacting” and “is it your hormones?” in the middle of an argument.",
          "<strong>Take things off her plate</strong> without being asked, and without announcing it.",
          "<strong>Protect her sleep.</strong> If she was up at 3am, the morning is yours.",
          "<strong>Offer to come to the doctor.</strong> Two people are harder to wave off than one.",
        ],
      },
      "She is not turning into someone else. She is going through something that has a name, and it goes better with someone on her side.",
      "<strong>And back to you:</strong> that's all. You don't have to explain every part of this yourself.",
    ],
    ps: "Your Protocol is the plan for your side of this, built from your answers. They are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
    psExtra: {
      item: "partner",
      text: "There is a version of this letter written from your own answers: one page, addressed to them, to print or send.",
      label: "See the page for your partner",
    },
  },
  {
    number: 9,
    subject: "The heat",
    preheader: "How long it really lasts, and what has evidence behind it.",
    body: [
      "It starts in your chest and climbs. Your face, your neck, a prickle of sweat, in the middle of a meeting or a sentence. Or you wake at 2am with the sheets soaked, throw the covers off, and ten minutes later you are cold.",
      "And nobody tells you how long this goes on. In the largest American study of it, hot flashes and night sweats lasted about seven years for the typical woman. Not a rough few months.",
      "That is why “just put up with it” is poor advice, and why you are allowed to want real help.",
      "What has evidence behind it:",
      {
        list: [
          "<strong>Hormone therapy</strong> is the most effective treatment there is for hot flashes and night sweats. It is not right for everyone, and it is a conversation with a clinician, not a decision to take from an email. More on it next week.",
          "<strong>Non-hormonal prescriptions</strong> exist, including newer ones made for hot flashes. If you can't or don't want to take hormones, ask for them by that name.",
          "<strong>CBT and clinical hypnosis</strong> have reasonable evidence for making hot flashes less disruptive, which surprises most people.",
        ],
      },
      "While you sort that out, the plain things make nights more bearable: a cool bedroom, layers you can throw off, a fan by the bed, a spare top within reach. Many women find that alcohol in the evening makes night sweats worse. It is an easy one to test for a week.",
      "Where to be careful: most supplements sold for hot flashes have not held up well in good studies. More on that in a few weeks.",
      "You are not being dramatic about being hot. Seven years is a long time to be told to open a window.",
    ],
    ps: "Your Protocol shows which parts of your plan matter most for the heat, and what to ask your doctor. Your answers are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
  },
  {
    number: 10,
    subject: "Hormone therapy, without the noise",
    preheader: "What the 2002 scare left out, and five questions to ask.",
    body: [
      "One friend says it gave her her life back. Your mother says it causes cancer. Your doctor changes the subject. And somehow you are the one who is supposed to decide.",
      "Here is where the fear comes from. In 2002 a large American study was stopped early, and the headlines said hormone therapy caused breast cancer and heart disease. Millions of women stopped taking it almost overnight.",
      "What the headlines left out: the women in that study were 63 on average, most of them more than ten years past menopause, and they were taking one older formulation.",
      "Where the experts are today: The Menopause Society's position is that for most healthy women under 60, or within ten years of their last period, who have bothersome symptoms, the benefits of hormone therapy generally outweigh the risks. It is the most effective treatment for hot flashes and night sweats, and it helps protect bone.",
      "It is not for everyone. A history of breast cancer, blood clots or stroke changes the picture, and that is exactly the conversation to have with someone who knows your history.",
      "It is also not a cure for everything. Women on it still need sleep, movement and food that work for them.",
      "Five questions to take with you:",
      {
        list: [
          "“Am I a candidate for hormone therapy? If not, why not?”",
          "“What form would you start me on, and why that one?”",
          "“What are the risks for someone with my history?”",
          "“If not hormones, what are my non-hormonal options?”",
          "“When do we review how it is going?”",
        ],
      },
      "I am not telling you to take it, or not to. I am telling you that you are owed a real conversation about it, and now you know what to ask.",
    ],
    ps: "Your Protocol ends with a doctor's brief written from your answers, with the questions to ask about your options. Your answers are still saved.",
    psBuyer: "The Doctor's Brief at the end of your Protocol has the questions to ask about your options, written from what you told us.",
  },
  {
    number: 11,
    subject: "Same habits, different body",
    preheader: "Why eating less stopped working, and what to do instead.",
    body: [
      "You eat the way you always have. Maybe better. You move as much. And your waist has changed anyway, and your jeans know it.",
      "So you do what always worked: eat less, add cardio. It doesn't work. You are hungrier and more tired, and it starts to feel like a personal failure.",
      "It isn't one. In the years around menopause the body tends to store more fat around the middle and to lose muscle faster, even when the scale barely moves. The rules changed, and nobody sent you the memo.",
      "What tends to help more than eating less:",
      {
        list: [
          "<strong>Strength work, twice a week.</strong> Muscle is what you are losing, and lifting something that is heavy for you is how you keep it. Your own bodyweight counts to start with.",
          "<strong>Protein at every meal.</strong> It helps you hold on to muscle, and it keeps you full.",
          "<strong>Don't slash your food.</strong> Eating very little makes it harder to keep muscle and harder to sleep.",
          "<strong>Sleep.</strong> A short night pushes your appetite up the next day. That is biology, not weakness.",
          "<strong>Look at alcohol.</strong> It costs you sleep, and it adds up quietly.",
        ],
      },
      "None of this is a promise about a number on a scale. It is about being strong in the body you have now, which is also what looks after your bones.",
      "If your weight is changing fast and you can't explain it, mention it to your doctor.",
      "You did not let yourself go. Your body changed the rules, and you are allowed to learn the new ones without hating the old you or the new one.",
    ],
    ps: "Your Protocol builds your eating and movement plans around the way you already eat and the week you already have. Your answers are still saved.",
    psBuyer: "The nutrition and movement sections of your Protocol are built around the way you already eat and move.",
  },
  {
    number: 12,
    subject: "Before you buy another supplement",
    preheader: "Five checks that take two minutes.",
    body: [
      "The bathroom shelf. The magnesium. The “hormone balance” blend. The powder from an ad you saw at 11pm. Each one bought on a hopeful evening.",
      "Being hopeful is not foolish. But that shelf is built to take advantage of it.",
      "Two things worth knowing.",
      "One: the placebo effect is large here. In trials of hot flash treatments, roughly a third of the women taking the dummy pill report a clear improvement. So “it worked for my friend” and “it worked for a few weeks” are both real experiences, and both weak evidence.",
      "Two: in the US, supplements are not checked for whether they work before they are sold, and “natural” does not mean harmless. Some interfere with medication. St John's wort is the classic example.",
      "Five checks before you pay:",
      {
        list: [
          "<strong>Does it list every ingredient and amount?</strong> “Proprietary blend” means they would rather not say.",
          "<strong>Is it tested by a third party?</strong> Look for USP or NSF on the label.",
          "<strong>Is it a subscription?</strong> Read the checkout twice.",
          "<strong>Does the claim sound like a cure?</strong> “Balance your hormones” and “melt belly fat” are marketing.",
          "<strong>Have you asked your pharmacist</strong> whether it is fine with what you already take? It is free and takes two minutes.",
        ],
      },
      "What is more often worth a conversation with your doctor: whether your vitamin D or your iron is actually low. Those can be tested, and treated properly if they are.",
      "You are not gullible for having tried. You were looking for help in the only place that was offering any.",
    ],
    ps: "Your Protocol has a supplement guide: what the research supports, what it doesn't, and what to check first. No doses, and nothing to buy. Your answers are still saved.",
    psBuyer: "The supplement guide in your Protocol says what the research supports, what it doesn't, and what to check first.",
  },
  {
    number: 13,
    subject: "The mother who shouts",
    preheader: "You were never a yeller. That is the part that stings.",
    body: [
      "You were never a yeller. That is the part that stings.",
      "Then a shoe isn't on, or a door slams, and a voice comes out of you that you don't recognize. Their face changes. You see it change.",
      "Later, in the bathroom or the car: <em>what are they going to remember?</em>",
      "If this is you, two things. First, it is one of the least talked-about parts of this stage, and you are far from the only one. Second, what shapes how a child holds a hard moment is very often what happens after it.",
      "The repair, in four lines:",
      {
        list: [
          "<strong>Wait until you are both calm.</strong>",
          "<strong>Name it, with no “but”.</strong> “I shouted at you this morning. That wasn't okay.”",
          "<strong>Take it off them.</strong> “It wasn't your fault. I've been very tired and my patience is short. That's mine to sort out.”",
          "<strong>Say what you'll try.</strong> “Next time I'm going to leave the room for a minute.”",
        ],
      },
      "With older children you can go one step further and give them the truth at their size: “My body is going through a change that messes with my sleep and my patience. It isn't you.”",
      "Children don't need a mother who never loses it. They need one who comes back.",
      "And for you: the guilt is information, not a verdict. It means your standards haven't moved. Your capacity has, for now.",
      "If you are shouting most days, or you feel you can't stop, that is worth help. Say it to your doctor in those words.",
    ],
    ps: "Your Protocol starts with why your patience runs out faster at this stage, and builds the plan from there. Your answers are still saved.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
  },
  {
    number: 14,
    subject: "Who you are after this",
    preheader: "The fear under all the others: that this is permanent.",
    body: [
      "Under all the other fears there is usually this one: that it is permanent. That the sharp, funny, capable woman is gone, and this tired stranger is who you get to be from now on.",
      "Here is what women further along say. Many describe the years after menopause very differently from what they feared: steadier, calmer, and a lot less interested in other people's opinions. The swings settle because the hormones stop swinging.",
      "Not everything disappears, and some things need looking after for good: your bones, your sleep, your heart. But “the rest of my life will feel like this” is not what most of them report.",
      "There is often anger on the way, too. About the years spent thinking it was you. About the appointments that went nowhere. That anger is reasonable, and it is useful.",
      "Three things to do with it:",
      {
        list: [
          "<strong>Tell one woman younger than you</strong> what you know now. Most women hear about this from family and friends, and most hear too late.",
          "<strong>Write down what bothered you most three months ago,</strong> and what does now. What has changed? What do you understand that you didn't then?",
          "<strong>Pick one thing you gave up</strong> because you were too tired, and do a small version of it this week.",
        ],
      },
      "You are not being replaced. You are in the hard middle of a change that has a beginning and an end.",
      "Reply and tell me how you are doing. I read every reply.",
    ],
    ps: "Your answers are still saved, and your Protocol is still the plan built from them.",
    psBuyer: "Your Protocol is here whenever you want to go back to it.",
  },
];

// ─── From an issue to an email ────────────────────────────────────────────────

export interface Reader {
  /** Already escaped */
  name: string;
  unsubscribeUrl: string;
  /** Not a buyer: back to her saved order */
  orderUrl?: string;
  /** A buyer: her Protocol, and the page that holds everything she has */
  protocolUrl?: string;
  extrasUrl?: string;
  owns?: { program?: boolean; partner?: boolean; audio?: boolean };
}

/** The one line about Bloomia, at the very end. Empty when there is nowhere to send her. */
function postscript(issue: Issue, reader: Reader): string {
  if (reader.protocolUrl) {
    const extra = issue.psExtra;
    if (extra && reader.extrasUrl && !reader.owns?.[extra.item]) {
      return p(`P.S. ${extra.text} ${link(reader.extrasUrl, extra.label)}`);
    }
    return p(`P.S. ${issue.psBuyer} ${link(reader.protocolUrl, "Open my Protocol")}`);
  }
  if (reader.orderUrl) return p(`P.S. ${issue.ps} ${link(reader.orderUrl, "Get my Protocol")}`);
  return "";
}

export function letterEmail(issue: Issue, reader: Reader): { subject: string; html: string } {
  const body = issue.body
    .map((block) =>
      typeof block === "string"
        ? p(block)
        : `<p style="${TEXT}">${block.list.map((line) => `→ ${line}`).join("<br/><br/>")}</p>`
    )
    .join("\n    ");

  return {
    subject: issue.subject,
    html: letter(
      issue.preheader,
      `
    ${p(`Hey ${reader.name},`)}
    ${body}
    ${p(SENDER)}
    ${postscript(issue, reader)}
  `,
      reader.unsubscribeUrl,
      "You get this letter once a week because you took the Bloomia assessment."
    ),
  };
}

/** The day (counted from the day she gave her email) each issue goes out on. */
export const letterDay = (issue: Issue): number => FIRST_LETTER_DAY + (issue.number - 1) * DAYS_BETWEEN_LETTERS;
