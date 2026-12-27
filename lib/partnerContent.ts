// "A page for your partner": every passage here is shown verbatim to a real partner.
// Addressed to the partner ("you"), about her ("she" / {name}). No partner gender assumed.
// Rules: hedged hormonal language, no diagnosis, no product, supplement or medicine named.

import type { PartnerContent } from "@/types/partner";

export const PARTNER: PartnerContent = {
  opening: [
    "{name} asked for this page. Not because something is wrong between you, but because explaining it out loud, to the person she most wants to understand, is harder than it sounds. The words don't come, or they come out as an apology.",
    "So this is the short version, written for you: what she told us she is dealing with, what may be going on underneath, and what tends to help. It is not medical advice or a diagnosis. It is a plain account of what you may have been seeing at home.",
  ],

  symptoms: {
    mood: {
      heading: "She snaps, then feels terrible about it",
      whatIsHappening:
        "The hormone changes of perimenopause and menopause can shorten the fuse. Many women describe a flash of irritation that arrives before they can catch it, over something small. The guilt afterward is usually worse than the snap, and she is often more alarmed by it than you are.",
      helps: [
        "Let the moment pass without matching her tone. Ten minutes of space beats winning the point.",
        "Accept the apology when it comes, briefly. She does not need a review.",
      ],
      avoid: [
        "Don't say \"calm down.\" It tells her she is the problem, which she already fears.",
        "Don't keep a tally of bad moments. She is keeping one already.",
      ],
    },

    anxiety: {
      heading: "She is anxious, and can't tell you why",
      whatIsHappening:
        "For many women, the hormone changes of this stage can bring anxiety with no obvious subject: dread on waking, a tight chest in the grocery store, worry that jumps from one thing to the next. Not being able to name a reason is part of what makes it frightening.",
      helps: [
        "Ask \"What would help right now?\" instead of \"What are you worried about?\" She may not know.",
        "Offer steadiness in practical form: do the drive, make the call, stay in the room.",
      ],
      avoid: [
        "Don't say \"there's nothing to worry about.\" She knows, and that is what scares her.",
      ],
    },

    brain_fog: {
      heading: "She loses words and forgets things",
      whatIsHappening:
        "The hormone changes of perimenopause and menopause can affect memory and concentration, and broken sleep makes it worse. She may stop mid-sentence hunting for an ordinary word, or forget what you told her yesterday. Many women quietly fear they are losing their mind.",
      helps: [
        "Give her the few seconds. If she wants the word supplied, she will look at you.",
        "Move shared logistics out of her head: a calendar you both see, a list on the fridge.",
      ],
      avoid: [
        "Don't say \"I already told you that.\" It confirms the fear she is trying not to have.",
        "Don't joke about her memory in front of others. It stings more than it shows.",
      ],
    },

    low_mood: {
      heading: "She seems flat, or low",
      whatIsHappening:
        "Many women describe a grayness at this stage: less pleasure in things they used to like, less energy for people, a sense of going through the motions. The hormone changes can play a part, and so can months of poor sleep. It can look like indifference. It rarely is.",
      helps: [
        "Keep inviting her to small things, and let a no be fine. A walk around the block counts.",
        "Sit with her without an agenda. Company that asks nothing is easier to accept than a pep talk.",
      ],
      avoid: [
        "Don't list what she has to be grateful for. She knows, and now she feels guilty too.",
      ],
    },

    fatigue: {
      heading: "She is exhausted all the time",
      whatIsHappening:
        "This is not the kind of tiredness a good weekend fixes. The hormone changes of this stage can drain energy directly and often disrupt rest as well, so she may start each day already behind. Many women keep everything running anyway, which hides how bad it is.",
      helps: [
        "Take over a whole task, including the remembering. \"I've got dinners this week\" beats \"what can I do?\"",
        "Decide together, out loud, what can slide for now.",
      ],
      avoid: [
        "Don't say \"we're all tired.\" It is true, and it lands as a dismissal.",
        "Don't suggest more exercise or an earlier bedtime. She has thought of it.",
      ],
    },

    sleep: {
      heading: "She is awake at 3 a.m.",
      whatIsHappening:
        "Waking in the small hours and not getting back to sleep is one of the most common complaints of this stage. The hormone changes of perimenopause and menopause can disturb the second half of the night, and a racing mind does the rest. After weeks of it, everything else gets harder.",
      helps: [
        "Agree in daylight on what works at night: whether she wants you left asleep, or would rather have company.",
        "Take the early shift when you can, so a bad night is followed by a slower morning.",
      ],
      avoid: [
        "Don't report how well you slept. She heard you.",
        "Don't offer sleep tips. She has read all of them.",
      ],
    },

    night_sweats: {
      heading: "She wakes up drenched",
      whatIsHappening:
        "Night sweats are sudden surges of heat during sleep, sometimes strong enough to soak the sheets, and are closely linked with the hormone changes of perimenopause and menopause. She may throw off the covers, get up to change, then lie there cold and wide awake, several times a night.",
      helps: [
        "Let the bedroom run colder than you would choose, and bring your own extra blanket.",
        "Switch to separate covers so she can throw hers off without negotiating.",
      ],
      avoid: [
        "Don't take it personally if she doesn't want to be held. Body heat is the problem, not you.",
      ],
    },

    hot_flashes: {
      heading: "Sudden waves of heat, out of nowhere",
      whatIsHappening:
        "A hot flash is a sudden rush of heat through the chest, neck and face, often with flushing, sweating and a pounding heart. For many women they come with the hormone changes of this stage, arrive without warning, and are especially unwelcome in a meeting or a restaurant.",
      helps: [
        "Hand over the thermostat, the car vents and the seat by the window, without discussion.",
        "Carry on normally while it passes. Being watched makes it feel longer.",
      ],
      avoid: [
        "Don't joke about it in company. She is already working hard to look fine.",
        "Don't say \"it's not even hot in here.\" Her body disagrees, and it wins.",
      ],
    },

    weight: {
      heading: "Her body is changing, whatever she does",
      whatIsHappening:
        "Many women find that weight settles around the middle at this stage, even when they eat and move the way they always have. The hormone changes of perimenopause and menopause can shift where the body stores fat. It can feel like her body has stopped listening to her.",
      helps: [
        "If she changes how she eats or moves, join in rather than watch. Cook it, walk it, skip the commentary.",
        "If she is harsh about her body, don't debate the facts. \"I like how you look\" is enough.",
      ],
      avoid: [
        "Don't offer diet or exercise advice unless she asks. She has likely tried harder than you know.",
      ],
    },

    palpitations: {
      heading: "Her heart races or pounds",
      whatIsHappening:
        "Some women notice their heart fluttering, racing or thumping at this stage, often at rest or in bed. The hormone changes of perimenopause and menopause can be involved, and it is frightening even when it passes quickly. Because it is her heart, it is worth mentioning to her doctor.",
      helps: [
        "Stay with her and stay calm until it settles. Sit down together and slow the room down.",
        "Encourage her to tell her doctor, and offer to go along. Getting it checked is the reassuring move.",
      ],
      avoid: [
        "Don't say \"it's probably nothing.\" Neither of you knows that, and she may stop telling you.",
        "Don't wait it out if it comes with chest pain, breathlessness or fainting. Call emergency services.",
      ],
    },

    joint_pain: {
      heading: "Her joints ache",
      whatIsHappening:
        "Stiff hands in the morning, sore knees on the stairs, an aching shoulder with no injury to explain it. Many women notice new joint pain at this stage, and the hormone changes of perimenopause and menopause can contribute. It is tiring in a low, constant way.",
      helps: [
        "Take the jobs that hurt without ceremony: jars, heavy bags, the laundry basket on the stairs.",
        "Build in slower starts. Mornings are often the stiffest part of the day.",
      ],
      avoid: [
        "Don't say \"we're all getting older.\" This arrived faster than age does.",
        "Don't hover. She wants a hand, not to be treated as fragile.",
      ],
    },

    libido: {
      heading: "She has lost interest in sex",
      whatIsHappening:
        "Desire often drops at this stage. The hormone changes of perimenopause and menopause can lower it directly, and exhaustion and feeling unlike herself in her own body do the rest. For many women it has little to do with how they feel about their partner, and they miss wanting it.",
      helps: [
        "Take the pressure off, explicitly. Say that nothing is expected, and mean it.",
        "Keep touch that leads nowhere: a hand on her back, a long hug. She needs to trust that it stops there.",
        "Let her lead, on her own timeline.",
      ],
      avoid: [
        "Don't keep score or mention how long it has been. Obligation ends desire quickly.",
        "Don't ask her to reassure you. She would be managing your feelings on top of her own.",
      ],
    },

    vaginal: {
      heading: "Sex has become uncomfortable for her",
      whatIsHappening:
        "The hormone changes of perimenopause and menopause can make vaginal tissue drier and more delicate, so sex that used to feel good can sting or hurt. Many women find it hard to bring up, and some put up with pain rather than say so.",
      helps: [
        "Make it plainly safe to say \"that hurts\" or \"not tonight,\" and stop the moment she does.",
        "Let her decide what kind of closeness is on the table, and treat that as the whole plan.",
        "If she wants to raise it with her doctor, back her up. Treatments exist, and her doctor can talk her through them.",
      ],
      avoid: [
        "Don't push through, or ask her to. Pain teaches her body to brace next time.",
      ],
    },

    skin_hair: {
      heading: "Her skin and hair are changing",
      whatIsHappening:
        "Many women notice drier skin or thinning hair at this stage, and the hormone changes of perimenopause and menopause can be part of the reason. It may look minor from the outside. To her it can feel like watching her own face become less familiar.",
      helps: [
        "Compliment her as she is now, about something particular. General reassurance bounces off.",
        "If she wants a new haircut or routine, treat it as reasonable, because it is.",
      ],
      avoid: [
        "Don't say \"I can't see any difference.\" She can, and it sounds like you are not looking.",
        "Don't call it vanity. It is about recognizing herself in the mirror.",
      ],
    },
  },

  notThis: [
    "It is not about you. The short temper and the distance are not a verdict on you, even on the days they land on you.",
    "It is not a choice or a lack of effort. She is likely trying harder than ever, with less to work with.",
    "It is not who she is now for good. For many women the hardest parts ease with time and the right support.",
    "It is not yours to fix for her. Being steady and on her side is the job.",
  ],

  alwaysHelps: [
    "Believe her. When she says how it feels, take that as the fact of the matter.",
    "Let the bad moments go by without making her manage your reaction to them.",
    "Take things off her plate without being asked, and without announcing it.",
    "Guard her sleep. Almost everything on this page is worse after a bad night.",
    "Ask what she needs today. The answer changes, sometimes by the hour.",
    "Tell her, in so many words, that you are not going anywhere.",
  ],

  talking: [
    "Pick a calm moment, not the aftermath of a bad one. Side by side works better than face to face: in the car, on a walk, doing the dishes. Ask, don't diagnose. She knows more about this than the page does; you are there to find out what it is like.",
    "One sentence that works: \"I read the page. I didn't know it was like this. What has it been like for you?\" Then listen for longer than is comfortable, and resist solving anything. If she isn't ready to talk, say the door is open and leave it there.",
  ],

  whenToGetHelp:
    "Encourage her to see her doctor about symptoms that are getting worse, heavy or unusual bleeding, or low mood most days. Chest pain, or palpitations with breathlessness or fainting, are urgent: call emergency services (911 in the US). If she ever talks about harming herself, call or text 988 (the US Suicide & Crisis Lifeline) or call emergency services, and stay with her.",

  closing:
    "You don't have to get this right every time. She isn't asking for a perfect response, only for someone who knows what is going on and stays on her side. She is still herself underneath all of it, and handing you this page was her way of saying she wants you close. Thank you for reading it.",
};
