-- Cloud-safe copy of supabase/seed/seed.sql for the hosted preview project.
-- Differences: no admin editor; writer/reviewer get a random, unknown password (cannot sign in).
-- Run ONCE in the Supabase SQL Editor. Regenerate from seed.sql if that file changes.
-- T019: development seed. Loaded by `supabase db reset` after migrations (config.toml [db.seed]).
-- The 8 goals are product data (FR-002) and must match packages/shared/src/constants.ts.
-- The 10 sample pieces are DEV-ONLY, original analysis (Principle III), template-compliant
-- (FR-012), and approved by a reviewer who is not the author (FR-014), so they stay valid
-- under can_publish (T032).

insert into public.goals (id, slug, name, sort_order) values
  (1, 'productivity', 'Productivity', 1),
  (2, 'money-career', 'Money & Career', 2),
  (3, 'confidence', 'Confidence', 3),
  (4, 'relationships', 'Relationships', 4),
  (5, 'health-energy', 'Health & Energy', 5),
  (6, 'leadership', 'Leadership', 6),
  (7, 'mental-clarity', 'Mental Clarity', 7),
  (8, 'creativity', 'Creativity', 8);

-- Seed CMS editors for LOCAL DEVELOPMENT ONLY. Seeds run only on `supabase db reset` against the
-- local stack, never on a hosted project. Sign in to the CMS with these emails and the password
-- 'local-dev-only'. Real editors are invited through Supabase Auth and added to public.editors.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email,
       extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), now(),
       '', '', '', '', '{"provider":"email","providers":["email"]}', '{}', now(), now()
from (values
  ('00000000-0000-4000-a000-000000000001', 'seed-writer@insightvault.local'),
  ('00000000-0000-4000-a000-000000000002', 'seed-reviewer@insightvault.local')
) as u(id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now()
from auth.users where email like 'seed-%@insightvault.local';

insert into public.editors (user_id, role) values
  ('00000000-0000-4000-a000-000000000001', 'writer'),
  ('00000000-0000-4000-a000-000000000002', 'reviewer');

do $seed$
declare
  p jsonb;
  pid uuid;
  rid uuid;
  item jsonb;
  i int;
  version timestamptz;
begin
for p in select * from jsonb_array_elements($json$[
{
  "slug": "the-two-minute-start", "title": "The Two-Minute Start",
  "goals": ["productivity", "mental-clarity"], "topics": ["procrastination", "habits"],
  "difficulty": "beginner", "est_minutes": 6, "tier": "free",
  "hook": "You don't avoid hard tasks because they are hard. You avoid them because starting feels vague.",
  "application": "Pick the task you have postponed longest. Write the first physical action on a sticky note and do only that for two minutes. Stop if you want to; most days you won't.",
  "one_liner": "Make starting so small that skipping it feels silly.",
  "insights": [
    ["Vagueness drives avoidance", "A task like 'sort out taxes' has no first move, so the brain treats it as a threat and looks elsewhere."],
    ["Starting is the expensive part", "Effort peaks in the first minutes. Once a task is open, continuing costs far less than beginning."],
    ["Shrink the entry, not the goal", "Keep the full goal, but define an opening step small enough to do while still feeling reluctant."],
    ["Momentum is real but short", "A started task stays mentally open, which pulls you back to it. Use that pull before it fades."]
  ],
  "cards": [
    ["Vague tasks feel heavy", "When a task has no obvious first step, your brain cannot picture doing it, so it reads the task as risky and steers you toward easier things. The fix is not more willpower. It is turning the task into a concrete first action you can see yourself doing right now."],
    ["Name the physical action", "Write the next step as something your hands do: open the spreadsheet, type the subject line, put on running shoes. Physical actions are easy to picture and hard to argue with. Abstract steps like 'think about the plan' invite more delay because nothing visibly happens when you do them."],
    ["Two minutes, then decide", "Promise yourself only two minutes on the first action. After that you may stop with a clear conscience. Usually you keep going, because the hardest part was opening the task. Even if you stop, you have broken the avoidance loop and made tomorrow's start easier."],
    ["Open loops pull you back", "Unfinished tasks stay active in memory and quietly nag for attention. Starting a task, even briefly, creates that open loop on purpose. You will find yourself thinking about it later, often with ideas, which makes returning to it feel natural instead of forced."],
    ["Stack starts, not hours", "Judge your day by how many important tasks you started, not by hours logged. Several honest starts beat one long session you never began. Over a week, small starts on the right tasks add up to real progress on work you would otherwise keep postponing."]
  ],
  "quiz": [
    {"q": "You keep postponing 'plan the team offsite'. What is the best first step?", "options": ["Block a full afternoon next week", "Open a doc and list three possible dates", "Wait until you feel motivated", "Ask someone else to do it"], "answer": 1, "why": "A concrete physical action removes the vagueness that drives avoidance."},
    {"q": "Why does a two-minute commitment work?", "options": ["Two minutes is enough to finish most tasks", "It lowers the cost of starting, which is the hardest part", "It tricks you into working all day", "It replaces the need for goals"], "answer": 1, "why": "Effort peaks at the start; once begun, continuing is cheaper."},
    {"q": "After two minutes you want to stop. What does the method suggest?", "options": ["Push on for an hour anyway", "Stop without guilt; you have still broken the avoidance loop", "Restart the timer until you finish", "Switch to a different hard task"], "answer": 1, "why": "Stopping is allowed. The open loop makes the next start easier."}
  ],
  "flashcards": [
    ["Why do we avoid vague tasks?", "No clear first step makes the task feel like a threat."],
    ["Where is effort highest?", "At the very start of a task."],
    ["How should a first step be written?", "As a physical action you can picture."],
    ["What is the two-minute rule?", "Commit to two minutes, then decide whether to continue."],
    ["What should you count each day?", "Starts on important tasks, not hours logged."]
  ]
},
{
  "slug": "your-daily-decision-budget", "title": "Your Daily Decision Budget",
  "goals": ["mental-clarity", "leadership"], "topics": ["decisions", "focus"],
  "difficulty": "intermediate", "est_minutes": 8, "tier": "free",
  "hook": "By late afternoon, small choices feel strangely hard. That is not laziness; it is a budget running low.",
  "application": "List five decisions you make every day that don't matter much. Set a default for each this week, and save your fresh morning hours for the one decision that does.",
  "one_liner": "Spend your best thinking on the choices that change outcomes.",
  "insights": [
    ["Choices draw on attention", "Every decision, even a trivial one, uses some focus. Many small ones leave less for the big ones."],
    ["Defaults remove decisions", "A pre-made rule turns a decision into a habit, which costs almost nothing to follow."],
    ["Timing matters", "Hard decisions made when you are fresh tend to be clearer than the same decisions made when tired."],
    ["Delegate reversible choices", "Decisions that are cheap to undo can be handed to others or made quickly."]
  ],
  "cards": [
    ["Small choices add up", "Deciding what to eat, which email to answer first and how to word a message each takes a little attention. None feels heavy alone, but together they wear down your focus. By the time an important decision arrives, you are deciding with what is left over."],
    ["Turn choices into defaults", "A default is a decision you make once and then simply follow: the same breakfast on weekdays, a fixed time for email, a standard reply for common requests. Defaults are not boring; they protect your attention for problems that actually need fresh, careful thought every time they appear."],
    ["Decide hard things early", "Most people think more clearly earlier in their working day, before meetings and interruptions pile up. Schedule your most important decision for that window. If it can wait until tomorrow morning, a short delay often produces a better choice than forcing it through when you are already worn out."],
    ["Sort by reversibility", "Ask whether a decision is easy to undo. If it is, decide fast or let someone else decide, and fix it later if needed. Save slow, careful thinking for choices that are expensive or impossible to reverse, such as hiring, large purchases or long commitments."],
    ["Leaders multiply the budget", "When a leader decides everything, the whole team waits on one tired brain. Clear principles let others make reversible calls without asking. The leader's attention is then free for the few decisions only they can make, and the team moves faster with fewer bottlenecks."]
  ],
  "quiz": [
    {"q": "It is 5 p.m. and you must choose between two job offers. What does the idea suggest?", "options": ["Decide now to get it over with", "Sleep on it and decide when fresh tomorrow", "Pick the higher salary automatically", "Ask a friend to choose for you"], "answer": 1, "why": "Hard, irreversible choices deserve your freshest attention."},
    {"q": "Which decision is the best candidate for a default?", "options": ["Whether to change careers", "What to eat for weekday breakfast", "Who to hire as a manager", "Whether to move cities"], "answer": 1, "why": "Repeated, low-stakes choices are ideal for defaults."},
    {"q": "Your team asks you about every small design tweak. What helps most?", "options": ["Answer faster", "Share principles so they can make reversible calls", "Ban design changes", "Hold more meetings"], "answer": 1, "why": "Principles let others decide reversible choices, freeing your attention."}
  ],
  "flashcards": [
    ["What does every decision use?", "Some of your limited attention."],
    ["What is a default?", "A decision made once and then followed as a rule."],
    ["When to make hard decisions?", "When you are freshest, usually early."],
    ["Which choices can be made fast?", "Reversible, cheap-to-undo ones."],
    ["How can leaders save attention?", "Give the team principles for reversible calls."]
  ]
},
{
  "slug": "pay-yourself-first", "title": "Pay Yourself First, Automatically",
  "goals": ["money-career"], "topics": ["saving", "automation"],
  "difficulty": "beginner", "est_minutes": 7, "tier": "free",
  "hook": "Saving what's left at the end of the month rarely works, because there is rarely anything left.",
  "application": "Set up an automatic transfer to savings for the day after payday, starting at an amount that feels slightly too small. Raise it by a little every three months.",
  "one_liner": "Save first, spend the rest, and let automation hold the line.",
  "insights": [
    ["Spending expands to fill income", "Money in a current account tends to get spent, whatever the income level."],
    ["Order beats discipline", "Moving savings out first removes the monthly temptation to skip it."],
    ["Start small, then step up", "A modest transfer you keep beats an ambitious one you cancel."],
    ["Make increases automatic", "Linking increases to raises or fixed dates grows savings without new willpower."]
  ],
  "cards": [
    ["Leftover saving fails", "If you plan to save whatever remains at the end of the month, spending gets first claim on every pound or dollar. Small purchases quietly use up the margin, and the leftover is usually close to zero. The problem is the order of operations, not a lack of effort."],
    ["Reverse the order", "Move a fixed amount to savings right after you are paid, before any other spending happens. You then budget with what remains. Because the money is already gone from your everyday account, you adapt to the smaller balance surprisingly quickly and rarely notice the difference after a month."],
    ["Automate the decision", "A manual transfer is a monthly decision you can talk yourself out of. A scheduled automatic transfer happens without asking you. Automation turns saving from a recurring act of willpower into a background system, which is far more reliable than good intentions during an expensive week."],
    ["Start slightly too small", "Choose an amount that feels almost too easy, perhaps a few percent of income. The goal in the first months is to make the habit stick, not to hit a big number. A plan you keep for years beats an aggressive plan you cancel after one tight month."],
    ["Step it up on schedule", "Every three months, or whenever you get a raise, increase the transfer a little. Putting part of each raise into savings means your lifestyle still improves while your savings rate climbs. Over several years, these small steps can lift your savings rate far above where you began."]
  ],
  "quiz": [
    {"q": "You get a 5% raise. What fits the idea best?", "options": ["Spend all of it to reward yourself", "Put part of it into your automatic savings transfer", "Stop saving until the next raise", "Save it only if money is left over"], "answer": 1, "why": "Linking increases to raises grows savings without feeling a cut."},
    {"q": "When should the automatic transfer run?", "options": ["At the end of the month", "Right after payday", "Whenever you remember", "Only in months with bonuses"], "answer": 1, "why": "Saving first means spending can't use up the money."},
    {"q": "Why start with an amount that feels too small?", "options": ["Small amounts earn more interest", "It makes the habit easy to keep", "Banks require it", "It avoids taxes"], "answer": 1, "why": "Consistency matters more than size at the start."}
  ],
  "flashcards": [
    ["Why does leftover saving fail?", "Spending takes first claim and leaves little."],
    ["What does pay yourself first mean?", "Move savings out right after payday."],
    ["Why automate savings?", "It removes the monthly decision to skip."],
    ["How big should the first transfer be?", "Slightly too small, so the habit sticks."],
    ["When to raise the transfer?", "Every few months or with each pay raise."]
  ]
},
{
  "slug": "how-to-ask-for-more", "title": "How to Ask for More at Work",
  "goals": ["money-career", "confidence"], "topics": ["negotiation", "salary"],
  "difficulty": "intermediate", "est_minutes": 9, "tier": "free",
  "hook": "Most raises are not given. They are asked for, by people who prepared better than their manager expected.",
  "application": "Start a simple 'evidence file' today: each week, note one result you delivered with a number attached. Before your next review, turn the top five into a one-page case.",
  "one_liner": "Bring evidence, name a number, and make it easy to say yes.",
  "insights": [
    ["Managers need a case to approve", "Your manager often has to justify a raise to someone else. Give them the material."],
    ["Results beat effort", "Outcomes with numbers persuade more than descriptions of how hard you worked."],
    ["Anchor with a specific figure", "A clear, researched number frames the conversation better than 'whatever is fair'."],
    ["A no can become a plan", "If the answer is no, ask what would make it yes and agree a date to revisit."]
  ],
  "cards": [
    ["Arm your manager", "Your manager may like you but still need approval from finance or their own boss. A short written summary of your results gives them something to forward and defend. You are not just asking for money; you are making it easy for an ally to argue on your behalf."],
    ["Lead with outcomes", "Describe what changed because of your work: revenue gained, hours saved, customers kept, errors reduced. Attach numbers wherever possible. Hard work matters, but decision makers fund results. A sentence like 'cut report time from two days to four hours' is stronger than 'I worked late most weeks'."],
    ["Name a researched number", "Look up pay ranges for your role and location, then ask for a specific figure near the upper part of a reasonable range. A precise number signals preparation. Saying 'whatever you think is fair' hands the framing to the other side, who will usually start lower than you would."],
    ["Pause after asking", "Once you state your number, stop talking. Silence feels uncomfortable, and many people rush to soften their request or offer a discount on themselves. Let your manager respond first. The pause shows confidence and gives them space to consider the request rather than react to your nerves."],
    ["Turn no into next steps", "If the answer is no, ask what specific results would justify the raise and agree a date to review them. Write it down afterwards in a short email. You leave with a plan instead of a rejection, and your manager is now committed to a clear, measurable path."]
  ],
  "quiz": [
    {"q": "Which statement is strongest in a raise conversation?", "options": ["I always stay late", "I reduced customer churn by 12% this year", "I deserve more after three years", "Everyone else got a raise"], "answer": 1, "why": "Specific outcomes with numbers persuade decision makers."},
    {"q": "Your manager says the budget is frozen. What is the best response?", "options": ["Accept and drop the subject", "Ask what results would justify it and agree a review date", "Threaten to quit", "Ask for a smaller amount immediately"], "answer": 1, "why": "Turning no into a plan keeps the raise on the table."},
    {"q": "Why name a specific researched number?", "options": ["It sounds aggressive", "It anchors the conversation in your favour", "Managers require exact numbers by law", "It avoids any negotiation"], "answer": 1, "why": "A precise figure frames the discussion and shows preparation."}
  ],
  "flashcards": [
    ["Why write up your case?", "Your manager can forward it to whoever approves the raise."],
    ["What persuades more than effort?", "Results with numbers."],
    ["What number should you ask for?", "A specific figure near the top of a researched range."],
    ["What to do after naming your number?", "Pause and let your manager respond."],
    ["How to handle a no?", "Ask what would make it yes and set a review date."]
  ]
},
{
  "slug": "confidence-from-small-proof", "title": "Confidence Comes From Small Proof",
  "goals": ["confidence"], "topics": ["self-belief", "habits"],
  "difficulty": "beginner", "est_minutes": 5, "tier": "free",
  "hook": "Waiting to feel confident before you act gets it backwards. Confidence is mostly a record of things you've done.",
  "application": "Choose one small thing that makes you slightly nervous, such as speaking first in a meeting. Do it three times this week and write down what actually happened each time.",
  "one_liner": "Act first, collect proof, and let confidence catch up.",
  "insights": [
    ["Confidence follows action", "Belief in your ability grows from evidence that you can do the thing."],
    ["Small reps count", "Tiny, repeated wins build more lasting confidence than rare big moments."],
    ["Record the evidence", "Memory favours failures; writing down successes balances the record."],
    ["Discomfort is not danger", "Nervousness before acting is normal and usually fades once you begin."]
  ],
  "cards": [
    ["Proof before feeling", "Many people wait to feel confident before they try something new. But confidence is largely a summary of past evidence. Without action there is no evidence, so the feeling never arrives. Acting while still unsure is not fake; it is how you collect the proof confidence is built from."],
    ["Small reps beat big leaps", "One dramatic success can feel like luck. Ten small ones feel like skill. Choose actions you can repeat often, such as asking one question in every meeting. Frequent, manageable wins steadily change how you see yourself, without the risk of one big public failure setting you back."],
    ["Write down what happened", "Your memory replays awkward moments and quietly forgets the times things went fine. Keep a short log of each small act and its real outcome. When doubt returns, read it. Written evidence is harder for your inner critic to dismiss than a vague sense that things went okay."],
    ["Nerves are a signal, not a stop", "A racing heart before speaking up feels like a warning, but it is the same arousal you feel before something exciting. It usually drops within a minute of starting. Treat nerves as a sign that you are stretching, and act anyway rather than waiting for them to disappear."],
    ["Raise the bar slowly", "Once a small act feels easy, choose a slightly harder one. Speaking first in a meeting becomes presenting a short update, then leading a discussion. Each step builds on proof from the last. Moving gradually keeps the challenge real without overwhelming you, so the confidence you gain stays put."]
  ],
  "quiz": [
    {"q": "You feel nervous about sharing ideas in meetings. What is the first step?", "options": ["Wait until you feel ready", "Ask one short question in your next meeting", "Volunteer to run the next big presentation", "Avoid meetings for a while"], "answer": 1, "why": "Small, repeatable actions build evidence without big risk."},
    {"q": "Why keep a written log of small wins?", "options": ["To show your manager", "Memory tends to favour failures, so writing balances it", "It is required for promotion", "To compare yourself to others"], "answer": 1, "why": "Written evidence counters the mind's bias toward remembering failures."},
    {"q": "Your heart races before speaking. What does the idea suggest?", "options": ["Take it as a sign to stay quiet", "Treat it as normal arousal and speak anyway", "Leave the room", "Wait until it stops completely"], "answer": 1, "why": "Nerves usually fade after starting; they are not a reason to stop."}
  ],
  "flashcards": [
    ["What is confidence built from?", "Evidence from past actions."],
    ["Big leap or small reps?", "Small, repeated wins."],
    ["Why log your wins?", "Memory over-weights failures."],
    ["What are pre-action nerves?", "Normal arousal that fades once you start."],
    ["How to progress?", "Raise the difficulty slowly once things feel easy."]
  ]
},
{
  "slug": "listen-to-understand", "title": "Listen to Understand, Not to Reply",
  "goals": ["relationships", "leadership"], "topics": ["listening", "communication"],
  "difficulty": "beginner", "est_minutes": 8, "tier": "free",
  "hook": "Most arguments are not about disagreement. They're about two people who both feel unheard.",
  "application": "In your next important conversation, before giving your view, summarise what the other person said and ask 'Did I get that right?'. Only continue once they say yes.",
  "one_liner": "People listen better once they feel heard.",
  "insights": [
    ["We rehearse instead of listen", "While others talk, we often plan our reply and miss what they mean."],
    ["Summaries prove listening", "Repeating someone's point in your own words shows you understood it."],
    ["Feeling heard lowers defences", "People become more open to your view once they know theirs registered."],
    ["Questions beat assumptions", "Asking what someone means avoids arguing against a point they never made."]
  ],
  "cards": [
    ["The reply trap", "In many conversations we are not really listening. We are waiting for a gap so we can say what we already planned. The other person senses this, repeats themselves more forcefully, and the exchange turns into two speeches. Real listening means pausing your reply until you understand theirs."],
    ["Summarise before you speak", "Before giving your opinion, restate the other person's point in your own words and ask if you got it right. It takes twenty seconds. It catches misunderstandings early and shows clearly that you were paying attention, which changes the tone of the whole conversation for both of you."],
    ["Heard people soften", "When someone feels their point has truly landed, they stop defending it so hard. Their attention becomes free to hear yours. This is why a quick summary often calms a tense discussion. You are not agreeing with them; you are simply removing their need to keep repeating themselves."],
    ["Ask what they mean", "Words like 'always', 'unfair' or 'soon' mean different things to different people. Instead of reacting to the word, ask a curious question: what would 'soon' look like for you? Clarifying first avoids long arguments about a position the other person never actually held."],
    ["Listening is leadership", "Teams share problems with leaders who listen without rushing to judge. That early warning is valuable. A leader who summarises concerns and asks questions hears about issues while they are still small, and earns trust that makes hard decisions easier to accept later on."]
  ],
  "quiz": [
    {"q": "Your partner says 'You never help around the house.' What is the best first response?", "options": ["List everything you did this week", "Summarise how they feel and ask what would help", "Point out the word 'never' is wrong", "Change the subject"], "answer": 1, "why": "Showing you heard them lowers defences before you share your view."},
    {"q": "What is the main purpose of summarising someone's point?", "options": ["To agree with them", "To prove you understood and catch misunderstandings", "To buy time for your reply", "To end the conversation"], "answer": 1, "why": "A summary confirms understanding; it does not mean agreement."},
    {"q": "A colleague says the deadline is 'unrealistic'. What should you do first?", "options": ["Argue that it is realistic", "Ask what a realistic deadline would look like to them", "Escalate to your manager", "Ignore the comment"], "answer": 1, "why": "Clarifying vague words avoids arguing past each other."}
  ],
  "flashcards": [
    ["What is the reply trap?", "Planning your answer instead of listening."],
    ["What should you do before giving your view?", "Summarise their point and check it."],
    ["Does summarising mean agreeing?", "No, it shows understanding."],
    ["How to handle vague words?", "Ask what they mean specifically."],
    ["Why does listening help leaders?", "People raise problems early when they feel heard."]
  ]
},
{
  "slug": "manage-energy-not-time", "title": "Manage Energy, Not Just Time",
  "goals": ["health-energy", "productivity"], "topics": ["energy", "rest", "scheduling"],
  "difficulty": "intermediate", "est_minutes": 12, "tier": "premium",
  "hook": "A perfectly planned calendar fails if you meet its hardest hours with nothing left in the tank.",
  "application": "For three days, rate your energy from 1 to 5 every two hours. Then move your most demanding task into your highest-energy slot and put routine work in your lowest.",
  "one_liner": "Schedule hard work for your best hours, and protect the recovery that makes them possible.",
  "insights": [
    ["Energy varies through the day", "Most people have predictable peaks and dips. Plans that ignore them waste the peaks."],
    ["Match task to energy", "Demanding work fits high-energy hours; routine work fits the dips."],
    ["Recovery is part of work", "Short breaks restore focus and make the next block more productive."],
    ["Sleep sets the ceiling", "No scheduling trick makes up for consistently short sleep."]
  ],
  "cards": [
    ["Hours are not equal", "An hour at your sharpest is worth far more than an hour when you are drained. Yet most calendars treat every slot the same. Paying attention to when you think best lets you get more done in fewer hours, simply by putting the right work in the right place."],
    ["Find your peaks", "For a few days, note your energy every two hours on a simple one to five scale. Patterns appear quickly: many people peak mid-morning and dip after lunch. Your pattern may differ. Knowing it turns vague tiredness into information you can plan around instead of fight against."],
    ["Match the work", "Put deep thinking, writing and hard decisions in your peak hours. Use dips for email, admin and routine calls that need less focus. You are not working less; you are spending each type of energy on the kind of task it suits, which lowers effort and raises quality at the same time."],
    ["Breaks are fuel", "Working straight through feels productive but steadily drains focus. A short walk, stretch or a few minutes away from screens every hour or so restores attention. Treat these pauses as part of the work, because the next block of effort depends on the recovery that came before it."],
    ["Sleep sets your ceiling", "Every energy plan rests on sleep. Short sleep lowers your peaks and deepens your dips, and no amount of coffee or clever scheduling fully fixes that. If your energy ratings are low across the whole day, look at bedtime and sleep consistency before rearranging your calendar again."]
  ],
  "quiz": [
    {"q": "You think most clearly at 9–11 a.m. When should you write the strategy proposal?", "options": ["After lunch", "9–11 a.m.", "Late evening", "Whenever a gap appears"], "answer": 1, "why": "Demanding work belongs in your highest-energy hours."},
    {"q": "Your energy is low all day, every day. What should you check first?", "options": ["Your to-do app", "Your sleep", "Your email settings", "Your desk layout"], "answer": 1, "why": "Sleep sets the ceiling for every other energy strategy."},
    {"q": "Why schedule short breaks?", "options": ["To look busy less often", "They restore focus for the next block", "They are required by law", "To reduce total work"], "answer": 1, "why": "Recovery makes the following work block more effective."}
  ],
  "flashcards": [
    ["Are all hours equal?", "No, energy varies through the day."],
    ["How to find your peaks?", "Rate energy every two hours for a few days."],
    ["What goes in peak hours?", "Deep, demanding work."],
    ["What are breaks for?", "Restoring focus for the next block."],
    ["What sets your energy ceiling?", "Sleep."]
  ]
},
{
  "slug": "make-expectations-explicit", "title": "Make Expectations Explicit",
  "goals": ["leadership", "relationships"], "topics": ["delegation", "management"],
  "difficulty": "intermediate", "est_minutes": 10, "tier": "free",
  "hook": "Most 'performance problems' start as expectations that only existed in the manager's head.",
  "application": "Next time you delegate, write three lines: what done looks like, when it is due, and how much freedom they have. Ask them to repeat it back in their own words.",
  "one_liner": "If it isn't said clearly, it isn't expected fairly.",
  "insights": [
    ["Unspoken standards cause friction", "People can't meet expectations they never heard."],
    ["Define done", "A clear picture of the finished result prevents rework."],
    ["State the level of freedom", "Say whether they should decide, recommend, or check in first."],
    ["Check understanding", "Having them restate the task reveals gaps before work begins."]
  ],
  "cards": [
    ["Hidden expectations", "Managers often carry a detailed picture of what they want and assume it is obvious. When the result differs, it looks like poor performance, but the real gap was communication. Before judging someone's work, ask whether you ever described what good looked like in plain, specific terms."],
    ["Describe the finish line", "Say what the finished result includes: format, length, audience, level of polish. 'A one-page summary for the board, rough is fine' leads to very different work than 'write something up'. A clear finish line saves both of you from rework and awkward conversations later on in the week."],
    ["Set the freedom level", "Tell people how much authority they have. Should they decide and inform you, recommend an option for you to approve, or check in before each step? Without this, confident people overstep and careful people wait. Naming the level up front avoids both problems and builds trust over time."],
    ["Ask for a read-back", "After delegating, ask the person to explain the task in their own words. It feels slightly formal, but it reliably surfaces misunderstandings while they are still cheap to fix. Frame it as checking your own clarity, not testing them, so it never feels like a quiz."],
    ["Write it down", "A short message summarising the task, deadline and freedom level gives everyone something to refer back to. Memory of a conversation fades and shifts. A written note protects the person doing the work as much as the manager, because it records exactly what was agreed between you."]
  ],
  "quiz": [
    {"q": "A report came back far longer than you wanted. What is the most likely root cause?", "options": ["The person is careless", "You never stated the expected length", "Reports are always too long", "They wanted to impress you"], "answer": 1, "why": "Unstated expectations are the most common cause of mismatched results."},
    {"q": "Which instruction sets the freedom level?", "options": ["Do your best", "Pick a vendor and tell me which you chose", "Let me know how it goes", "This is important"], "answer": 1, "why": "It states that they decide and inform you."},
    {"q": "Why ask someone to repeat the task back?", "options": ["To test their memory", "To surface misunderstandings early", "To slow them down", "To create a paper trail for discipline"], "answer": 1, "why": "A read-back reveals gaps while they are cheap to fix."}
  ],
  "flashcards": [
    ["Where do many performance problems start?", "Unspoken expectations."],
    ["What does 'define done' mean?", "Describe what the finished result includes."],
    ["What are the freedom levels?", "Decide, recommend, or check in first."],
    ["What is a read-back?", "The person restates the task in their own words."],
    ["Why write the task down?", "Memory of conversations fades and shifts."]
  ]
},
{
  "slug": "the-daily-idea-quota", "title": "The Daily Idea Quota",
  "goals": ["creativity"], "topics": ["ideas", "brainstorming"],
  "difficulty": "beginner", "est_minutes": 7, "tier": "free",
  "hook": "Good ideas are rare because we only produce a handful, then judge each one harshly.",
  "application": "Each morning this week, write ten ideas on one question, such as 'ten ways to improve my commute'. Don't judge them until the list is complete.",
  "one_liner": "Quantity first, judgement later; quality hides in the long list.",
  "insights": [
    ["Volume produces quality", "The best ideas usually appear after the obvious ones are used up."],
    ["Separate generating from judging", "Criticising while generating shuts down new ideas."],
    ["Constraints help", "A specific question gives the mind something to push against."],
    ["Practice builds the skill", "Generating ideas daily makes it faster and less effortful."]
  ],
  "cards": [
    ["The obvious come first", "The first few ideas on any topic are usually the same ones everyone else thinks of. They are not bad, but they are rarely special. Pushing past them is where original thinking starts, which is why a fixed quota of ten forces you beyond the easy answers into new ground."],
    ["Don't judge while you generate", "Evaluating each idea as it appears slows you down and makes you cautious. Write everything, including silly ideas, until the list is done. Judge afterwards with fresh eyes. Separating the two modes keeps the flow going and often turns a weak idea into the seed of a good one."],
    ["Ask a sharp question", "'Be more creative' gives your mind nothing to work with. 'Ten ways to make onboarding faster' does. A specific question with a clear target narrows the search and makes ideas easier to find. Constraints are not the enemy of creativity; they give it direction and a starting point."],
    ["Bad ideas lead somewhere", "An impractical idea can contain a useful piece. 'Hire a chef for the office' might become 'host a monthly team lunch'. When reviewing your list, look for parts worth keeping rather than whole ideas to accept or reject. Combining fragments is often where the best solutions come from."],
    ["Make it a daily rep", "Like any skill, idea generation improves with practice. Ten ideas a day feels hard at first and much easier after a couple of weeks. Over a month you produce hundreds of ideas, and even if only a few are excellent, that is far more than waiting for inspiration ever gives you."]
  ],
  "quiz": [
    {"q": "You need a new name for a product. What is the best approach?", "options": ["Wait for inspiration", "List twenty names without judging, then review", "Pick the first good one", "Ask for one perfect suggestion"], "answer": 1, "why": "Volume without judgement pushes past obvious options."},
    {"q": "Which prompt is most likely to produce useful ideas?", "options": ["Be more innovative", "Ten ways to cut customer wait time", "Think outside the box", "Improve things"], "answer": 1, "why": "Specific questions give the mind a clear target."},
    {"q": "An idea on your list is clearly impractical. What should you do?", "options": ["Delete it immediately", "Look for a useful part to adapt", "Stop generating ideas", "Restart the list"], "answer": 1, "why": "Fragments of weak ideas often lead to strong ones."}
  ],
  "flashcards": [
    ["Why aim for quantity?", "The best ideas come after the obvious ones."],
    ["When should you judge ideas?", "After the list is complete."],
    ["Why ask a specific question?", "Constraints give creativity direction."],
    ["What to do with impractical ideas?", "Look for parts worth keeping."],
    ["How does the skill improve?", "Daily practice."]
  ]
},
{
  "slug": "the-worry-window", "title": "The Worry Window",
  "goals": ["mental-clarity", "health-energy"], "topics": ["anxiety", "focus", "rest"],
  "difficulty": "advanced", "est_minutes": 14, "tier": "premium",
  "hook": "Telling yourself to stop worrying rarely works. Giving worry a scheduled time often does.",
  "application": "Set a fifteen-minute 'worry window' at the same time each day. When a worry appears outside it, jot it down and postpone it. In the window, review the list and write one next step for each worry you can act on.",
  "one_liner": "Postpone worry to a set time, then turn what you can into action.",
  "insights": [
    ["Suppression backfires", "Trying not to think about something tends to make it return more often."],
    ["Postponing is easier than stopping", "Delaying a worry to a set time is more achievable than banishing it."],
    ["Writing creates distance", "A worry on paper feels smaller and more specific than one in your head."],
    ["Sort worries by control", "Some worries need action; others need acceptance. Treat them differently."]
  ],
  "cards": [
    ["Stopping makes it louder", "When you tell yourself not to think about a worry, part of your mind keeps checking whether you are thinking about it. That checking keeps the worry active. This is why forced calm often fails. A gentler approach is to give the worry a time and place instead of fighting it."],
    ["Schedule the worry", "Pick a fifteen-minute window at the same time each day, ideally not right before bed. When a worry shows up at other times, tell yourself you will deal with it in the window. Postponing feels possible in a way that stopping does not, and many worries fade before the window arrives."],
    ["Write it down", "Keep a note on your phone or a small pad. Writing a worry down shows your brain it has been captured, so it does not need to keep repeating it. On paper, a vague dread often turns into a specific question, which is much easier to think about calmly and clearly."],
    ["Act or accept", "In the window, sort each worry. If you can do something, write one concrete next step and schedule it. If you cannot control it, note that and practise letting it sit without solving it. Mixing the two leads to endless mental rehearsal of problems that have no action attached."],
    ["Protect the rest of the day", "Over time, the window trains your mind that worries have a proper place. Focus improves during work and evenings feel lighter. If worry is intense or constant, or affects sleep and daily life, it is worth speaking to a doctor or therapist rather than relying on a technique alone."]
  ],
  "quiz": [
    {"q": "A worry about a work presentation pops up during dinner. What fits the method?", "options": ["Try hard to stop thinking about it", "Write it down and save it for your worry window", "Rehearse the presentation in your head", "Check email to feel in control"], "answer": 1, "why": "Capturing and postponing is easier than suppressing."},
    {"q": "In the worry window, a worry is about the economy. What should you do?", "options": ["Plan a detailed response", "Note it is outside your control and practise accepting it", "Research it for an hour", "Move it to tomorrow's window"], "answer": 1, "why": "Uncontrollable worries need acceptance, not endless planning."},
    {"q": "When should you seek professional help?", "options": ["Never; the technique is enough", "When worry is intense or affects sleep and daily life", "Only if the window takes longer than fifteen minutes", "After trying for a full year"], "answer": 1, "why": "Persistent, disruptive worry deserves support beyond a self-help technique."}
  ],
  "flashcards": [
    ["Why does suppressing worry fail?", "Checking for the thought keeps it active."],
    ["What is a worry window?", "A fixed daily time to deal with worries."],
    ["Why write worries down?", "It captures them and makes them specific."],
    ["How to sort worries?", "Act on what you control; accept what you don't."],
    ["When to seek help?", "When worry is intense, constant, or disrupts life."]
  ]
}
]$json$::jsonb) loop
    insert into public.content_pieces (
      slug, title, hook, application_section, one_liner, source_type, difficulty, est_minutes,
      formats, tier, status, ai_assisted, author_id
    ) values (
      p->>'slug', p->>'title', p->>'hook', p->>'application', p->>'one_liner', 'original',
      p->>'difficulty', (p->>'est_minutes')::smallint, '{text}', p->>'tier', 'draft', false,
      '00000000-0000-4000-a000-000000000001'
    ) returning id into pid;

    i := 0;
    for item in select * from jsonb_array_elements(p->'insights') loop
      i := i + 1;
      insert into public.key_insights (piece_id, position, heading, body)
      values (pid, i, item->>0, item->>1);
    end loop;

    i := 0;
    for item in select * from jsonb_array_elements(p->'cards') loop
      i := i + 1;
      insert into public.idea_cards (piece_id, position, title, body)
      values (pid, i, item->>0, item->>1);
    end loop;

    i := 0;
    for item in select * from jsonb_array_elements(p->'quiz') loop
      i := i + 1;
      insert into public.quiz_questions (piece_id, position, prompt, options, correct_index, explanation)
      values (pid, i, item->>'q', item->'options', (item->>'answer')::smallint, item->>'why');
    end loop;

    i := 0;
    for item in select * from jsonb_array_elements(p->'flashcards') loop
      i := i + 1;
      insert into public.flashcard_points (piece_id, position, front, back)
      values (pid, i, item->>0, item->>1);
    end loop;

    insert into public.piece_goals (piece_id, goal_id, is_primary)
    select pid, g.id, g.slug = p->'goals'->>0
    from public.goals g
    where g.slug in (select jsonb_array_elements_text(p->'goals'));

    insert into public.piece_topics (piece_id, topic)
    select pid, jsonb_array_elements_text(p->'topics');

    select content_updated_at into version from public.content_pieces where id = pid;

    insert into public.content_reviews (piece_id, reviewer_id, piece_updated_at, checklist, approved_at)
    values (
      pid, '00000000-0000-4000-a000-000000000002', version,
      '{"substance": {"non_obvious_insights": true, "no_filler": true, "quiz_tests_application": true}}',
      now()
    ) returning id into rid;

    update public.content_pieces
    set status = 'published', current_review_id = rid, published_at = now()
    where id = pid;
end loop;
end;
$seed$;
