// The 8-Week Sleep Program: every word a buyer reads.
// Six sessions based on CBT-I, the safety questions asked before session 1, and the disclaimer.
// Plain text only. Shapes are in types/program.ts; the pages are under app/program.

import type { ProgramContent } from "@/types/program";

export const PROGRAM: ProgramContent = {
  screenIntro:
    "One part of this program, the sleep window, means spending less time in bed for a few weeks, and that can make you sleepier during the day before it helps. For some people that stretch of extra tiredness is a real risk, so we ask these questions first. Please answer honestly: a yes does not shut you out of the program, it only changes one part of it.",

  screen: [
    {
      id: "bipolar_or_mania",
      text: "Have you ever been diagnosed with bipolar disorder, or had a manic or hypomanic episode?",
    },
    {
      id: "epilepsy_or_seizures",
      text: "Do you have epilepsy, or have you ever had a seizure?",
    },
    {
      id: "pregnant",
      text: "Are you pregnant, or could you be?",
    },
    {
      id: "shift_work",
      text: "Do you work nights, or shifts that rotate between days and nights?",
    },
    {
      id: "sleepiness_dangerous",
      text: "Would being sleepy put you or someone else in danger in your daily life, for example long drives, operating machinery, or caring for someone through the night?",
    },
    {
      id: "sleep_apnea",
      text: "Have you been told you have sleep apnea that is not being treated, or do you snore loudly with pauses in your breathing, gasping or choking in your sleep?",
    },
    {
      id: "falls_or_doctor_advice",
      text: "Do you have a condition that makes a fall dangerous, or has a doctor told you not to cut back on your sleep?",
    },
    {
      id: "under_five_hours",
      text: "Are you currently sleeping less than 5 hours on most nights?",
    },
  ],

  screenedOutNote:
    "Thank you for answering honestly. You will do the whole program, every session and every practice, except the sleep window, and your program page will not shorten your time in bed. Where the window would appear you will see a gentler routine instead, and if any of your answers is something you have not yet talked through with a doctor, it is worth raising at your next visit.",

  sessions: [
    // ───────────────────────── Session 1 ─────────────────────────
    {
      number: 1,
      unlockDay: 0,
      title: "Why you wake at 3am",
      minutes: 10,
      intro:
        "If you are reading this tired, you are in the right place. This first session is about what has been happening to your nights, and why the harder you work at sleep, the further away it tends to get. You will finish with a diary to start tomorrow morning and one change to make tonight.",
      sections: [
        {
          heading: "What these nights are like",
          paragraphs: [
            "You fall asleep without much trouble, and then you are awake. The clock says something close to 3. Maybe you are hot, maybe your heart is going a little fast, maybe there is no reason you can find. You lie there doing the math on how many hours are left, and the math makes it worse. By the time the alarm goes off you feel as if you have already done a day's work.",
            "What wears you down is not only the tiredness. It is the dread that starts creeping in around dinner, the sense that your own bed has become a place where you fail at something. Many women at this stage describe it as not feeling like themselves: shorter-tempered, foggier, less able to enjoy the things they used to enjoy. If that is how it has been for you, this program was written with you in mind.",
          ],
        },
        {
          heading: "The three things that run your sleep",
          paragraphs: [
            "It helps to know what you are working with. Sleep is run by three systems, and all three can shift during perimenopause and menopause. The first is sleep drive, a pressure that builds every hour you are awake, a bit like hunger. The longer you have been up and the more active your day, the stronger it gets. Sleeping, napping and dozing all spend it, which is why sleeping late or an evening doze on the couch can leave you with less to fall asleep on later.",
            "The second is your body clock, which sets the hours when your body expects to be asleep and awake. It takes its main cue from the time you get up and see daylight. When your mornings move around, a late one after a bad night and an early one for work, the clock loses its footing and the signal for sleep at night gets weaker. A clock that gets the same cue every morning tends to give a clearer, stronger signal every night.",
            "The third is arousal, your body's alert system. It is meant to turn down at night so the other two can do their work. Stress, worry, a surge of heat, a noise, or simply the thought 'I have to sleep' can turn it back up. At this stage of life sleep often becomes lighter, and by the early hours most of your sleep drive has been spent, so a small jolt at 3am can be enough to bring you fully awake where once you would have slept through it.",
          ],
        },
        {
          heading: "How a few bad nights become a pattern",
          paragraphs: [
            "Here is the loop that keeps broken sleep going long after whatever started it. You have a bad night. The next day you are tired and worried about tonight. So you do the sensible-seeming things: go to bed early to catch up, stay in bed late to make up the hours, rest on the couch in the afternoon. Each of these spreads a limited amount of sleep over more hours in bed.",
            "Sleep spread thin is light sleep, with more gaps in it. More gaps mean more time lying awake, and time lying awake in bed teaches your body something unhelpful: that bed is a place for being alert, planning and worrying. Now the bed itself turns up your alert system, and you can feel sleepy on the couch and wide awake the moment your head touches the pillow. That brings another bad night, and the loop turns again.",
            "Notice that the loop does not need the original cause to keep going. Night sweats, a stressful year or a run of early mornings may have started it, but the catching up, the long hours in bed and the worry are what feed it now. That is useful to know, because those are the parts you can change, and they are what the next seven weeks are about.",
          ],
        },
        {
          heading: "Why trying harder backfires",
          paragraphs: [
            "Almost everything else in your life responds to effort. Sleep does not. You cannot make yourself fall asleep any more than you can make yourself hungry; you can only set up the conditions and let it come. Trying to sleep is itself a kind of alertness. You monitor your body, check the clock, judge how it is going, and each check tells your alert system there is a job to be done.",
            "This program is based on cognitive behavioral therapy for insomnia, usually shortened to CBT-I. It is your program pageroach medical guidelines recommend first for long-running insomnia. It does not ask you to try harder. It asks you to do a few specific things at specific times, consistently, so that sleep drive and your body clock grow strong enough to carry you through more of the night, and so that bed goes back to being a place where you sleep.",
            "Some of what you will be asked to do can feel backwards at first, like getting up at the same time after a bad night, or leaving the bed when you cannot sleep. Each piece is there to break one link of the loop you just read about. It tends to take a few weeks to feel a difference, and the early weeks are often the hardest. Go at the pace the sessions set, one change at a time.",
          ],
        },
        {
          heading: "Your sleep diary",
          paragraphs: [
            "From tomorrow morning you will keep a sleep diary on your program page. It takes about a minute and it is the backbone of the program. Memory is a poor witness to sleep: one terrible night colors a whole week, and a decent night is forgotten by lunch. The diary gives you an honest picture of what your nights are doing, and from next week your personal schedule is worked out from it.",
            "Fill it in within an hour of getting up, while the night is fresh. Your answers are estimates and they are meant to be. Please do not check the clock during the night to get them right. A rough guess in the morning is all that is needed, and clock-watching at night is one of the habits you will be dropping. If you miss a morning, skip it and carry on the next day. These are the seven things it asks.",
          ],
          steps: [
            "When you got into bed.",
            "When you turned out the light and tried to sleep. This can be later than getting into bed.",
            "Roughly how many minutes it took you to fall asleep.",
            "How many times you woke during the night.",
            "Roughly how many minutes you were awake in total across those wake-ups.",
            "When you woke for the last time.",
            "When you got out of bed.",
          ],
        },
        {
          heading: "Tonight: one getting-up time, seven days a week",
          paragraphs: [
            "There is one change to make now. Choose a time to get up and keep it every day, weekends included, whatever kind of night you had. Pick a time you can realistically hold on your earliest regular morning, because the whole point is that it never moves. Your bedtime can stay as it is for this week. The morning is the anchor, and everything else in the program hangs from it.",
            "A fixed getting-up time does two things. It gives your body clock the same cue every day, and it means that after a short night you carry more sleep drive into the next evening instead of spending it on sleeping late. The morning after a bad night this will feel unkind. Get up anyway, open the curtains or step outside for a few minutes of daylight, and let the tiredness work for you at bedtime.",
            "You may feel a little more tired for the first several days. That is expected, and it usually settles as your mornings become regular. If you are ever too sleepy to drive safely, do not drive. Next week, once you have seven mornings of diary behind you, you will start on the two changes that do most of the work in this program.",
          ],
          steps: [
            "Choose a getting-up time you can keep on your earliest regular morning.",
            "Set one alarm for it, every day of the week, out of reach of the bed.",
            "Get up when it goes off, whatever the night was like.",
            "Get some daylight within the first half hour.",
          ],
        },
      ],
      practice: {
        title: "Before session 2",
        items: [
          "Choose your getting-up time and keep it every morning this week, weekends included.",
          "Get daylight within half an hour of getting up: open the curtains, sit by a window, or step outside.",
          "Fill in your sleep diary each morning within an hour of getting up. Estimates are fine.",
          "Leave your bedtime as it is for now. Do not go to bed early or sleep late to catch up.",
          "Notice, without trying to fix it yet, what you do when you are awake in the night.",
        ],
      },
    },

    // ───────────────────────── Session 2 ─────────────────────────
    {
      number: 2,
      unlockDay: 7,
      title: "Your bed is for sleep",
      minutes: 10,
      intro:
        "You have a week of fixed mornings and a week of diary behind you, and starting is the hardest part. This session holds the two changes that do most of the work in this program: what you use your bed for, and how long you spend in it. Read it when you have a quiet quarter of an hour, because you begin tonight.",
      sections: [
        {
          heading: "When your bed stops feeling like rest",
          paragraphs: [
            "You may know this moment. You are nodding off in front of the television, you walk to the bedroom, and by the time you lie down you are wide awake. Or the tightness begins earlier, while you are brushing your teeth, a low dread about what the night will bring. It can feel as if your own body has turned against you in the one place you most want to let go.",
            "What is happening is learning, the ordinary kind. Your body links places with what happens in them. After many nights of lying awake, bed has become linked with being awake: with heat, frustration, planning tomorrow, checking the time. The couch has no such history, so you can doze there. Something learned through repetition can be relearned the same way, and that is what the four rules below are for. They are simple, and they ask a lot of you.",
          ],
        },
        {
          heading: "The four rules of the bed",
          paragraphs: [
            "These rules are known as stimulus control, and they are among the most studied parts of CBT-I. The aim is that nearly every minute you spend in bed is spent asleep or drifting toward it, so that bed and sleep become linked again. Use your bed for sleep and for sex. Reading, phones, television, work, and lying there thinking all move elsewhere for the length of the program.",
            "Go to bed only when you are sleepy, which is different from tired. Tired is worn out, heavy, done with the day. Sleepy is eyelids dropping, head nodding, reading the same line twice. You can be exhausted and not sleepy at all. If your usual bedtime comes and you are not sleepy, stay up in low light doing something quiet until you are, however late that turns out to be.",
            "If you are in bed and find yourself wide awake, at the start of the night or at 3am, get up and go to another room. The usual guide is roughly 15 to 20 minutes, but do not time it and do not look at a clock. Go by the feeling: when you notice you are wide awake, or starting to get frustrated, that is the signal. Come back when you feel sleepy again, and repeat as often as the night requires.",
          ],
          steps: [
            "Use your bed only for sleep and sex.",
            "Go to bed only when you are sleepy, not just tired, and not because the clock says so.",
            "When you notice you are wide awake in bed, get up and go to another room. Do not check the time.",
            "Do something quiet in low light, and return to bed when you feel sleepy.",
            "Repeat as many times as you need to, and get up at your fixed time whatever happened.",
          ],
        },
        {
          heading: "What to do when you are up at night",
          paragraphs: [
            "Set this up before you need it. Choose a chair or a corner of the couch, and leave there a lamp with a dim, warm bulb, a blanket or a light wrap, and something to do that is calm and easy to put down: a book you have read before, a magazine, a jigsaw puzzle, knitting, quiet audio. Keep it dull enough that you will not mind stopping when the sleepiness comes back.",
            "Leave the phone, the news, email and anything to do with work alone, and do not use the time to get chores done, or your body learns that 3am is a productive hour. Move slowly and keep a path clear so you are not crossing a dark house half asleep. Getting up will feel like giving up on the night. It is the opposite. Lying in bed awake is what keeps the link between bed and wakefulness alive.",
            "The first few nights you may be up two or three times, and you may sleep less than usual. That short-term loss raises your sleep drive, which helps the nights that follow. The getting up often becomes less frequent over a couple of weeks, as the bed starts to mean sleep again. If a night comes when you are too warm, too sore or too unsteady to get up, stay put and rest. One night off the rule does not undo the work.",
          ],
        },
        {
          heading: "Naps",
          paragraphs: [
            "A nap spends sleep drive that you want to have saved up at bedtime. For the length of this program, the ideal is no naps. If you truly need one, to be safe to drive or because a day has become unmanageable, keep it to 20 to 30 minutes, set an alarm, and take it before 3pm. Safety comes first: a short early nap costs far less than driving while you are drowsy.",
            "The harder one is the nap you do not plan, the slide into sleep on the couch at 8:30 in the evening. That doze can take the edge off your sleep drive right before you need it. If evenings are when you fade, sit somewhere more upright, keep the lights a little brighter until your bedtime is near, or do something with your hands. You are saving that sleepiness for bed.",
          ],
        },
        {
          heading: "Your sleep window",
          audience: "window",
          paragraphs: [
            "Now the second change. Over months of broken nights, time in bed tends to stretch: early to bed, late to rise, eight or nine hours in bed to collect five or six hours of sleep. The sleep window reverses that. For a few weeks you spend only about as long in bed as you are currently sleeping, so that your sleep is pressed into one solid block instead of being scattered through a long night.",
            "Your program page works your window out from your diary. It looks at how much sleep you are actually getting on average and matches your time in bed to that, never less than 6 hours however short your nights have been. Your getting-up time stays where you set it last week, and the window tells you the earliest time you go to bed. Each week your program page looks at your latest diary and adjusts the window in 15-minute steps.",
            "Be ready for the first one to two weeks to be tiring. You will be staying up later than feels natural, and you may feel flat, slow or irritable during the day. This is the hardest stretch of the whole program and it is temporary: the tiredness is sleep drive building, which is what tends to deepen your sleep. The bed rules still apply inside your window. If you are not sleepy when it opens, stay up until you are.",
            "Because you will be sleepier than usual for a while, the safety rules below are not optional. Please read them now, tell someone you live with what you are doing if you can, and keep to them for as long as you are using the window. Stopping the window for safety is never a failure of the program. The rest of the program carries on without it, and you can talk to your doctor about whether to return to it.",
          ],
          steps: [
            "Do not drive or operate machinery when you feel sleepy. Plan around it for these weeks: share the driving, take transit, or postpone long trips.",
            "Take extra care with anything where a lapse of attention could hurt you or someone else, such as ladders, sharp tools or hot pans.",
            "If you feel unsafe, stop the window and go back to your usual hours in bed.",
            "If your mood drops sharply, or you feel unusually wired, speeded up or unlike yourself, stop the window, go back to your usual hours, and talk to your doctor.",
            "If your answer to any of the safety questions changes, for example you become pregnant or start working nights, stop the window and go back to your usual hours.",
          ],
        },
        {
          heading: "Your steady routine",
          audience: "no_window",
          paragraphs: [
            "Because of your answers to the safety questions, your program page will not shorten your time in bed. You will work toward the same goal, sleep gathered into one steadier block, by a gentler road: regular hours at both ends of the night, without cutting them back. It asks for the same consistency, and it leaves your total time in bed alone.",
            "Keep the getting-up time you set last week, every day. Then look at your diary and find the time when you have actually been falling asleep on most nights, not the time you have been getting into bed. Make that your bedtime for now, and treat it as the earliest you go to bed, not a deadline. If it comes and you are not sleepy, stay up in low light until you are. Going to bed early to catch up is the one thing to avoid.",
            "The four bed rules apply to you in full, with one adjustment. If getting up in the night is not safe for you, because of balance, a risk of falls, or someone you need to stay near, then sit up in bed or move to a chair in the bedroom, with a dim light and something quiet, until you feel sleepy again. The principle is the same: do not lie there fighting to sleep. If daytime sleepiness worries you at any point, rest, and raise it with your doctor.",
          ],
          steps: [
            "Keep your fixed getting-up time, seven days a week.",
            "Set your bedtime at the time you have actually been falling asleep, according to your diary.",
            "Go to bed at that time or later, and only when you are sleepy.",
            "Do not shorten your time in bed, and do not go to bed early to make up for a bad night.",
          ],
        },
      ],
      practice: {
        title: "Before session 3",
        items: [
          "Follow the four bed rules every night. Set up your chair, lamp and something quiet to do before tonight.",
          "Keep your getting-up time and your morning daylight, seven days a week.",
          "If you are doing the sleep window, open your program page to see it and keep to the safety rules. If you are not, set your steady bedtime from your diary.",
          "No naps if you can manage it. If you need one, keep it to 20 to 30 minutes, before 3pm, with an alarm.",
          "Keep filling in the diary each morning. This week's entries shape next week's schedule.",
        ],
      },
    },

    // ───────────────────────── Session 3 ─────────────────────────
    {
      number: 3,
      unlockDay: 14,
      title: "The wind-down, and the heat",
      minutes: 10,
      intro:
        "Two weeks in, you have been doing the most demanding parts of the program. This session is kinder: it is about the hour before bed, and about the heat that wakes so many women at this stage. Nothing here replaces the bed rules or your schedule. It makes them easier to keep.",
      sections: [
        {
          heading: "From full speed to lights out",
          paragraphs: [
            "For a lot of women the day does not end so much as stop. There is the last email, the kitchen, someone else's needs, a scroll through the phone that was meant to take five minutes, and then straight into bed with your mind still running at full speed. Then comes the unfair part: you are exhausted, and you are lying there buzzing, further from sleep than you were on the couch an hour ago.",
            "Sleep is not a switch. Your alert system needs time to step down, and it will not do that while you are still solving problems or taking in new things. A wind-down is a stretch of 45 to 60 minutes before bed that belongs to no one else and has no goal. It is not a routine for making yourself sleep, because that would be effort again. It is simply a buffer between the day and the night.",
          ],
        },
        {
          heading: "Building your buffer",
          paragraphs: [
            "Decide when your wind-down starts by counting back 45 to 60 minutes from your bedtime, or from the opening of your sleep window, and set a quiet alarm for it. When it goes off, the day's work is over, whether or not it is finished. Close the laptop, put tomorrow's things by the door, lower the lights, and change into what you sleep in, so that your body gets the message early.",
            "Then do something you find pleasant and undemanding, outside the bedroom. A warm shower or bath, a few slow stretches, music, a paper book, a puzzle, a conversation that is not about logistics. What matters is less the activity than its temperature: nothing urgent, nothing competitive, nothing that asks you to decide anything. Keep the same few things most nights, so that the sequence itself becomes a cue that the day is closing.",
            "If you are using the sleep window, the wind-down also solves a practical problem, which is how to stay awake until your window opens. Do the quiet part sitting up, not lying down, and if you feel yourself nodding, stand up, fold some laundry, or walk around the house for a few minutes. A doze on the couch at this hour spends the sleep drive you have been building all day. Save the sleepiness for the bed.",
          ],
          steps: [
            "Set an alarm for 45 to 60 minutes before your bedtime.",
            "When it goes off, stop work, chores, email and planning.",
            "Dim the lights and get ready for bed early in the buffer.",
            "Spend the rest on something calm, outside the bedroom.",
            "Go to bed when your bedtime has come and you are sleepy.",
          ],
        },
        {
          heading: "Light and screens",
          paragraphs: [
            "Light is the main signal your body clock reads. Bright light in the morning tells it the day has begun, which is why you have been getting daylight after you get up. Bright light late in the evening tells it the day is still going, and can push back the point at which you feel sleepy. So in the last hour, use lamps in place of overhead lights, and keep the bathroom light low when you brush your teeth.",
            "Screens matter for two reasons, and the light is the smaller one. The bigger one is what is on them. News, messages, work, shopping and endless video are built to hold your attention, and held attention is the opposite of winding down. You do not have to give screens up. Put the phone to charge outside the bedroom when your buffer starts, and if you watch something, make it familiar and gentle, on a television across the room and not a phone in your hand.",
          ],
        },
        {
          heading: "Caffeine and alcohol",
          paragraphs: [
            "Caffeine masks the feeling of sleep drive without removing the need for sleep, and it stays in the body for many hours, longer for some people than for others. A coffee at 3pm can still be at work at bedtime. Even if you fall asleep without trouble, it can make sleep lighter and wake-ups more likely. A reasonable place to start is to keep caffeine to the morning and stop by noon, remembering tea, soda, energy drinks and dark chocolate, and then watch your diary for two weeks.",
            "Alcohol is more deceptive, because it can help you fall asleep. As it wears off in the second half of the night, sleep tends to become lighter and more broken, right around the hours you are already waking, and it can also set off flushes and sweats. You do not have to stop drinking to do this program. Try keeping it to earlier in the evening, with food, finishing at least three hours before bed, and have some nights without. Your diary will show you what it does to your nights.",
          ],
        },
        {
          heading: "A cooler bed",
          paragraphs: [
            "Waking soaked, throwing the covers off and then lying there chilled is one of the most draining parts of this stage, and it can make you wary of your own bed. Nothing in this section treats hot flashes or night sweats. It is about comfort: making a sweat less disruptive when it comes, so that the wake-up is shorter and you can settle again sooner. If your sweats are frequent or severe, talk to your doctor or pharmacist about treatment options, including hormone therapy.",
            "Start with the room. Cooler than you would choose for the daytime is the general aim, with a fan or an open window if you can manage it, since moving air helps as much as the temperature does. If you share a bed with someone who likes it warm, separate covers let each of you have what you need. Then think in layers: a sheet and one or two light blankets you can push down or pull up half asleep, in place of one heavy comforter that is all or nothing.",
            "Choose light, loose nightclothes in a fabric that does not hold damp against your skin, and set up your bedside before you get in: a spare top, a small towel, a glass of cool water. Some women like a cool pack wrapped in a cloth, or a second pillow to swap to. The point of the preparation is that when you wake hot, everything you need is within arm's reach, and nothing requires a light or a decision.",
          ],
          steps: [
            "Cool the room and get air moving before you go to bed.",
            "Make the bed in light layers you can adjust without sitting up.",
            "Wear something light and loose.",
            "Put a spare top, a small towel and cool water within reach.",
          ],
        },
        {
          heading: "After a sweat: keeping the wake-up short",
          paragraphs: [
            "What turns a two-minute wake-up into a ninety-minute one is often not the heat itself. It is what follows: the light going on, the trip to the bathroom mirror, the look at the clock, the thought that the night is ruined. So the plan for a sweat is to do as little as possible, as calmly as possible, in the dark, and to have decided that in advance.",
            "Push the covers down, let the air reach you, and breathe out slowly while the heat passes, which it usually does within a few minutes. If you are damp, dry off with the towel and change your top by feel. Pull a layer back up as you cool, so that you do not wake again from cold. Then lie back and let yourself rest. If you find you are wide awake after all, the bed rule from session 2 applies: get up, go to your chair, and come back when you are sleepy.",
          ],
          steps: [
            "Covers down, lights off, and stay lying down if you can.",
            "Slow breaths out while the heat passes.",
            "Dry off and change your top if you need to, by feel.",
            "Pull one layer back up as you cool.",
            "Do not check the time. Rest, and get up only if you find you are wide awake.",
          ],
        },
      ],
      practice: {
        title: "Before session 4",
        items: [
          "Set a wind-down alarm for 45 to 60 minutes before bed and keep the buffer every night this week.",
          "Charge your phone outside the bedroom from the start of your wind-down.",
          "Keep caffeine to the morning, and on nights you drink alcohol, finish at least three hours before bed.",
          "Set up your bed and bedside for heat: light layers, a spare top, a towel, cool water.",
          "Carry on with the bed rules, your getting-up time, your schedule and the diary.",
        ],
      },
    },

    // ───────────────────────── Session 4 ─────────────────────────
    {
      number: 4,
      unlockDay: 21,
      title: "The 3am mind",
      minutes: 9,
      intro:
        "This session is about what goes on in your head when you are awake in the dark, and what to do with it. You will not be asked to think positively or to empty your mind. You will give your worries a better hour of the day, and practice no longer working at sleep.",
      sections: [
        {
          heading: "Why everything looks worse at 3am",
          paragraphs: [
            "At 3am a problem that was manageable at lunch can look like the end of something. Your health, your children, money, a remark you made in a meeting, whether you will ever sleep properly again: they arrive one after another, each darker than the last. In the morning many of them have shrunk back to their daytime size, and you may wonder what that was about. It can leave you feeling you cannot trust your own mind.",
            "There are ordinary reasons for it. In the middle of the night the parts of the brain that reason, plan and keep things in proportion are at their least active, while the parts that scan for threats stay on duty. You are also alone, in the dark, with nothing to do and no way to act on anything. A tired brain with a problem and no means of solving it does what brains do: it goes around again.",
            "So here is a rule worth adopting: nothing gets decided at 3am. Thoughts at that hour are real thoughts, but they are poor information about your life. You do not have to argue with them or prove them wrong. It is enough to recognize the hour, 'this is the 3am version', and to know that you have a time set aside to look at it properly in daylight. The next two sections give you that time.",
          ],
        },
        {
          heading: "Worry time",
          paragraphs: [
            "Worries come at night partly because night is the first quiet moment they have had all day. Worry time gives them an appointment earlier on. It is 15 to 20 minutes in the early evening, well before your wind-down, at a table with pen and paper, and not in the bedroom. It sounds too simple to matter. It is a common part of CBT-I, and it tends to work better on paper than in your head.",
            "Write down whatever is on your mind, large and small, one line each. For each one, ask whether there is anything you can do about it. If there is, write the very next small step and when you will take it. If there is not, write 'nothing to do tonight' beside it. Putting that in ink is its own kind of permission. When the time is up, close the notebook and leave it where it is.",
            "Then, when a worry turns up in bed, you have an answer that is true: 'I have dealt with that as far as I can today', or 'that goes on tomorrow's page'. You are not suppressing the thought, which tends to make it louder. You are postponing it to a time when you can actually do something about it. Expect to need a week or two of practice before your mind starts to take you at your word.",
          ],
          steps: [
            "Pick a regular time in the early evening, at least two hours before bed.",
            "Sit at a table with paper and set a timer for 15 to 20 minutes.",
            "List what is on your mind, one line each.",
            "Beside each, write the next small step and when you will take it, or 'nothing to do tonight'.",
            "When the timer goes off, close the notebook and leave the room.",
          ],
        },
        {
          heading: "Tomorrow's list",
          paragraphs: [
            "A good share of what circles at night is not worry at all. It is remembering: the form that needs signing, the call to return, the thing you must not forget to tell someone. Your mind keeps these in the air because it does not trust that they are stored anywhere else. Give it somewhere. At the end of worry time, or at the start of your wind-down, write tomorrow's list: the handful of things you need to do, in the order you will do them.",
            "Keep it short and specific, five or six items you could truly get done, with the first one small enough to start without thinking. Leave the list where you will see it in the morning, not by the bed. If something comes to you after lights out and will not let go, keep a small pad beside your night chair and write it down there the next time you are up. Then it is held somewhere, and you can stop holding it yourself.",
          ],
        },
        {
          heading: "When your mind races in bed",
          paragraphs: [
            "Some nights the thoughts will come anyway, fast and in no order. The instinct is to wrestle them: to push them out, to force your mind blank, to run through every trick you know. All of that is effort, and effort is alertness. The other way is to stop fighting. Let the thoughts go by without picking any of them up, the way you would let traffic pass outside a window.",
            "It helps to give your attention somewhere plain to rest. Feel the weight of your body on the mattress, starting at your feet and moving slowly upward. Or follow your breath out, making the out-breath a little longer than the in-breath, and count the breaths to ten before starting again. When you notice you have drifted back into thinking, which you will, come back without scolding yourself. The coming back is the whole practice.",
            "And change the aim. You are not in bed to achieve sleep. You are there to rest, and resting is fine. Lying quietly in the dark, comfortable, with your eyes closed, is worth something to your body even when sleep takes its time. Say exactly that to yourself: 'resting is fine'. The pressure tends to lift, and sleep often comes once it is no longer being chased. If instead you find you are wide awake or wound up, get up, as in session 2.",
          ],
        },
        {
          heading: "Dropping the effort, and the clock",
          paragraphs: [
            "Look at the things you do in order to sleep. Going to bed early just in case. Lying very still. A particular pillow, an eye mask, a precise order of steps that must not be disturbed. Canceling plans to protect the night. Some of these are harmless comforts, and you can keep any you simply like. The ones to let go are the ones that have become rules, where you feel anxious if you miss them, because they tell your alert system that sleep is fragile and has to be guarded.",
            "The clock is the first to go. Every time you check it at night you do a calculation, hours slept, hours left, how tomorrow will be, and the answer never helps you sleep. Turn the clock to face the wall or put it in a drawer, keep your phone out of the room, and rely on your alarm to tell you when it is morning. Until it goes off, the time is simply night.",
            "The last piece is how you talk to yourself about tomorrow. After a poor night the thought is usually 'I will be useless'. Look back at your own record: you have had bad nights before and got through the day, tired but functioning. Days after a bad night are often better than 3am predicted. Keep your plans, do not cancel things in order to rest, and let the day be ordinary. The less a bad night is allowed to cost, the less there is to dread about the next one.",
          ],
        },
      ],
      practice: {
        title: "Before session 5",
        items: [
          "Hold worry time every evening: 15 to 20 minutes, on paper, at least two hours before bed.",
          "Write tomorrow's list before your wind-down and leave it outside the bedroom.",
          "Turn the clock away or remove it, and keep your phone out of the bedroom at night.",
          "When your mind races in bed, let the thoughts pass and remind yourself that resting is fine. If you are wide awake, get up.",
          "Keep the bed rules, your getting-up time, your schedule, the wind-down and the diary going for the next two weeks.",
        ],
      },
    },

    // ───────────────────────── Session 5 ─────────────────────────
    {
      number: 5,
      unlockDay: 35,
      title: "Adjusting your window",
      minutes: 9,
      intro:
        "You have had two weeks since the last session, and you now have five weeks of diary. This session is about reading that record for yourself, so that you understand why your schedule changes the way it does and can make sensible decisions when life gets in the way. It also covers the weeks that go badly, because there will be some.",
      sections: [
        {
          heading: "Five weeks in",
          paragraphs: [
            "By now you may be noticing changes, or you may be feeling that you have worked hard for very little. Both are common at this point. Progress in sleep is rarely a straight line. It tends to look like a run of better nights, a bad one that feels like being back at the start, then a few more good ones. The trouble is that the bad night is the one you remember.",
            "That is why the diary matters more than your impression. Before you read on, open your program page and look at your first week beside your most recent one. Look at how long it takes you to fall asleep and how long you are awake during the night. Then ask yourself, separately, how your days have been. Whatever you see, it is a truer account than the story a tired mind tells at 3am, and this session is about how to read it.",
          ],
        },
        {
          heading: "Reading your own diary",
          paragraphs: [
            "The most useful single number in your diary is called sleep efficiency. The name is clinical but the idea is plain: of the time you spent in bed, how much of it were you asleep. If you were in bed for 8 hours and slept for 6, your sleep efficiency was 75 percent. If you were in bed for 6 and a half hours and slept for 6, it was about 92 percent. The same six hours of sleep, and a very different night to live through.",
            "A high number means your sleep is gathered together: you fall asleep fairly quickly and the gaps in the night are short. A low number means a lot of time in bed awake, which is the thing that keeps bed linked with wakefulness. No one sleeps at 100 percent, and you should not aim to. Sleep specialists generally treat somewhere around 85 percent and above as solid sleep, with some wakefulness in every ordinary night.",
            "Read the week and not the night. One night tells you almost nothing, because sleep varies for all sorts of reasons. The weekly average is what counts, and your program page works from that. It is also worth looking for patterns of your own: whether the worse nights follow late caffeine, a drink, a skipped wind-down, a stressful day or a warm room. Those are the levers you personally have, and your diary is the only place they show up.",
          ],
        },
        {
          heading: "How the weekly adjustment works",
          audience: "window",
          paragraphs: [
            "Each week your program page takes your latest diary, works out your average sleep efficiency, and adjusts your window. When you have been asleep for most of your time in bed, the window grows by 15 minutes, which means you go to bed 15 minutes earlier. When a good part of the night is still being spent awake, the window stays as it is or shrinks by 15 minutes, though never below 6 hours. Your getting-up time does not move.",
            "Fifteen minutes can feel insultingly small when you are tired. The small step is deliberate. Add time faster than your sleep can fill it, and the extra goes to lying awake, which is how the trouble started. Growing the window a quarter of an hour at a time lets your sleep stretch to fill it while staying solid. Over the coming weeks those steps add up, and the window tends to settle at the amount of sleep your body needs now, which may not be the number you had in mind.",
            "A week where the window holds or shrinks is not a failed week. It is information, and it usually means the block of sleep needs a little longer to firm up. Resist the urge to help the numbers along. The window can only fit you if the diary is honest, so record the bad nights as they were. The safety rules from session 2 apply for as long as you use the window: no driving when sleepy, and stop if you feel unsafe or your mood drops sharply.",
          ],
        },
        {
          heading: "Consolidating your routine",
          audience: "no_window",
          paragraphs: [
            "You have been keeping regular hours without shortening your time in bed, and your diary can now tell you how that is going. Look at your sleep efficiency across the last two weeks, and at the two places where time in bed most often gets lost: the stretch before you fall asleep, and the stretch after your final waking, before you get up. Small, steady adjustments at those two ends are your version of this session.",
            "If you are regularly lying awake for a long time at the start of the night, your bedtime may still be a little ahead of your sleepiness. You can try moving it 15 minutes later for a week and seeing what the diary shows. This is a small shift toward the time you are already falling asleep, not a cut to your sleep, and it should never leave you feeling less safe or less steady in the daytime. If in doubt, leave your bedtime where it is.",
            "If you wake before your alarm and find you are wide awake, treat it as you would at 3am: get up, or sit up with a dim light if getting up is not safe for you, and go back to bed only if sleepiness returns. Lying awake through the early morning is the habit most likely to loosen what you have built. Beyond that, the work now is repetition. Same getting-up time, same bedtime or later, bed rules, wind-down, worry time. A routine steadies sleep by being boring.",
          ],
          steps: [
            "Check your diary for long stretches awake at the start or the end of the night.",
            "If falling asleep takes a long time on most nights, try a bedtime 15 minutes later for one week.",
            "When you are wide awake in the early morning, get up or sit up, and go back to bed only if you get sleepy.",
            "Keep everything else the same for two weeks before you change anything more.",
          ],
        },
        {
          heading: "When a week goes badly",
          paragraphs: [
            "At some point you will have a bad week. A deadline, a sick child, an argument, a heat wave, or no reason you can name, and the nights fall apart. The thought that comes with it is usually 'it has stopped working' or 'I am back to square one'. That thought is worth catching, because what you do in the days after a bad stretch matters more than the stretch itself.",
            "The moves that feel natural are the old ones: an early night, a late morning, a long nap, a day spent in bed. They are the same moves that built the loop in session 1. So do the plain thing instead. Get up at your time. Go to bed at your time or later, when you are sleepy. Leave the bed when you are wide awake. A bad night raises your sleep drive, and if you do not spend it on catching up, it tends to pay you back within a night or two.",
            "If you have let things slide for a week, there is no need to start the program over or to make up for it. Pick the schedule up again tonight, exactly where it was. Be as matter-of-fact with yourself as you would be with a friend. You have not lost what you learned. The bed rules and the fixed morning are skills now, and skills tend to come back quickly once you use them again.",
          ],
        },
        {
          heading: "Travel, illness and a partner who snores",
          paragraphs: [
            "When you travel, take the getting-up time with you. Across one or two time zones, keep your usual hours by the local clock from the first morning and get outside in daylight early. Across more, expect a few ragged days and go easy on yourself: local getting-up time, morning light, no long naps. If you are using the window and a trip involves long drives or early flights, pause the window for those days and return to it when you are home.",
            "When you are ill, in pain or running a fever, rest comes first. Sleep when your body asks for it, stay in bed if you need to, and set your schedule aside. Illness is not the time to hold a routine. When you are well again, go back to your fixed getting-up time right away and to your last window or bedtime, and expect things to settle over several days. One week of sickbed hours does not undo the weeks before it.",
            "A partner who snores, or who keeps different hours, is a real obstacle and not a small one. Talk about it in daylight and treat it as a practical problem the two of you are solving together. Earplugs, steady background noise, separate covers or going to bed at different times can all help, and sleeping in separate rooms for a while is a reasonable choice that says nothing about the relationship. If their snoring is loud, with pauses or gasps, encourage them to see their own doctor about it.",
          ],
        },
      ],
      practice: {
        title: "Before session 6",
        items: [
          "Once a week, open your diary and read the week as a whole: time to fall asleep, time awake in the night, and your sleep efficiency.",
          "Follow your schedule as your program page sets it. If you are not using the window, keep your steady hours and change no more than 15 minutes at a time.",
          "After any bad night, do the plain thing: same getting-up time, no early night, no sleeping late.",
          "Notice what tends to come before your worse nights, such as late caffeine, alcohol, a skipped wind-down or a warm room.",
          "Keep the wind-down, worry time and the diary going for both weeks.",
        ],
      },
    },

    // ───────────────────────── Session 6 ─────────────────────────
    {
      number: 6,
      unlockDay: 49,
      title: "Keeping it",
      minutes: 9,
      intro:
        "This is the last session. It is about the months after the program: how to notice when your sleep is starting to slip, what to go back to, and when to ask for more help than a program can give. By the end you will have a short plan of your own, written in your own words.",
      sections: [
        {
          heading: "What you have built",
          paragraphs: [
            "Seven weeks ago your nights were something that happened to you. Whatever your sleep looks like now, some things are different. You know what drives your sleep and what unsettles it. You have a morning that does not move, a bed that is for sleeping, a way of ending the day, a place to put your worries, and seven weeks of your own record. None of that is taken away by a bad night.",
            "It is worth being honest about what the program does not do. It does not stop night sweats, and it does not turn you into someone who never wakes. Brief wake-ups are part of ordinary sleep at every age, and tend to become more frequent as we get older. What can change is what happens next: whether a wake-up is a few quiet minutes, or the start of two hours of dread. The aim from here on is sleep you no longer have to be afraid of.",
          ],
        },
        {
          heading: "Your early signs",
          paragraphs: [
            "Sleep problems rarely come back overnight. They come back the way they arrived, through small, reasonable adjustments. Sleeping late on Saturday, and then every weekend. The phone finding its way back to the bedside. Going to bed at 9 because you are worn out. Lying awake for an hour because getting up feels like too much bother. Checking the clock again. Each is harmless once, and together they rebuild the loop.",
            "There are signs in how you feel as well. The flicker of dread in the evening. Thinking about sleep during the day. Planning tomorrow around how tonight might go. Take a few minutes now to think about which of these are most like you, since everyone has two or three favorites. Those are your early signs, and naming them in advance is what lets you catch a slip in the first week and not the third month.",
          ],
        },
        {
          heading: "The three things to return to",
          paragraphs: [
            "When you notice your early signs, or after two or three poor weeks, you do not need all six sessions again. You need three things, and you already know how to do them. They are the core of the program, and you can use them as a reset at any point in your life: after an illness, a bereavement, a change of job, a bad winter. They are listed below so you can find them quickly.",
            "Give the reset two weeks before you judge it, and start your diary again for those two weeks so that you are reading a record and not a mood. If you were using the sleep window and your nights have spread out again, with a lot of time awake in bed, you can also go back to the last window that suited you and move on from there in 15-minute steps, keeping to the same safety rules as before.",
          ],
          steps: [
            "Your fixed getting-up time, seven days a week, with daylight soon after.",
            "The bed rules: bed only when sleepy, out of bed when wide awake, back when sleepy.",
            "No catching up: no early nights, no sleeping late, no long or late naps.",
          ],
        },
        {
          heading: "When to ease off",
          paragraphs: [
            "This program is strict on purpose, and you are not meant to live at that strictness forever. Once your sleep has been steady for a month or so, you can loosen things one at a time and watch what happens. Let the getting-up time flex by up to an hour on weekends. Read in bed for ten minutes if you miss it. Stop the diary, and pick it up again only when you want to check something.",
            "Change one thing, give it two weeks, and keep it if your sleep holds. If it does not, put that one back. The getting-up time is the piece most worth keeping close to fixed for good, because so much else hangs from it. And there are times to set the rules aside altogether: when you are ill, grieving, caring for someone at night, or in a stretch of life that simply has to be gotten through. Sleep as you can, and come back to the three things afterward.",
          ],
        },
        {
          heading: "When to see a doctor",
          paragraphs: [
            "A self-guided program has limits, and some sleep problems need a doctor, not more effort from you. Please make an appointment if any of the following applies. If you snore loudly, or someone has noticed pauses in your breathing, gasping or choking while you sleep. If your legs feel restless, crawling or painful at night and you have to move them to get relief. If your poor sleep comes with low mood on most days, or with losing interest in things you usually care about.",
            "See a doctor, too, if you have followed the program for the full eight weeks and your sleep has not improved, or if you are so sleepy in the daytime that you doze off without meaning to. Take your sleep diary with you. It is the kind of record a doctor will want to see, and it will save you both time. You can ask about a referral to a sleep specialist or to a clinician trained in CBT-I, who can tailor this approach in ways a program cannot.",
            "And one thing that should never wait. If you have thoughts of harming yourself, or feel you cannot keep yourself safe, call or text 988, the US Suicide & Crisis Lifeline, at any hour, or call emergency services. Long stretches of bad sleep can make everything feel heavier, and you do not have to carry that alone or wait for a regular appointment. Reaching out at that moment is the right thing to do, whatever the hour.",
          ],
        },
        {
          heading: "Writing your plan",
          paragraphs: [
            "Finish by writing your own plan, on paper, in a few lines under the five headings below. It should be short enough to read in a minute on a bad morning, and in your own words, because you are the one who will need to believe it. Keep it somewhere you will find it: inside the cover of your worry-time notebook, or in the drawer by your bed.",
            "Then put a date in your calendar one month from now, and another at three months, to open your program page, look at where your sleep is, and read your plan again. Checking in on a good month is as useful as checking in on a bad one, because it shows you how much variation is ordinary for you. You did the work of these eight weeks on very little sleep, and that is no small thing. The plan is how you keep what it gave you.",
          ],
          steps: [
            "My early signs: the two or three habits or feelings that tell me my sleep is slipping.",
            "My three things: my getting-up time, the bed rules, and no catching up.",
            "What helps me most: the two or three parts of the program that made the biggest difference to me.",
            "My triggers: what tends to come before my worse nights.",
            "When I will get help: the signs that mean I call my doctor, and 988 if I am ever in crisis.",
          ],
        },
      ],
      practice: {
        title: "From here on",
        items: [
          "Write your plan today under the five headings, and put it where you will find it.",
          "Keep your getting-up time, the bed rules and the diary going until the end of week eight.",
          "After week eight, loosen one thing at a time and give each change two weeks.",
          "Set calendar reminders for one month and three months from now to check in on your sleep and reread your plan.",
          "If any of the reasons to see a doctor applies to you, make your program pageointment this week and take your diary with you.",
        ],
      },
    },
  ],

  disclaimer:
    "Bloomia offers lifestyle guidance for general wellbeing. It is not medical advice, diagnosis or treatment, and it does not replace care from a doctor who knows you. See a doctor if you snore loudly with pauses in your breathing, if your legs are restless or painful at night, if poor sleep comes with low mood on most days, or if your sleep has not improved by the end of the program. If you have thoughts of harming yourself, call or text 988 (the US Suicide & Crisis Lifeline) or contact emergency services right away.",
};
