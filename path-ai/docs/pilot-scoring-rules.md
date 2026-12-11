# Pilot scoring rules

Status: **draft for counsellor/specialist review** (December 2026). This note describes what the
code does. It does not show that the method is valid.

## Current versions

| What | Version | Where |
|---|---|---|
| Question bank | `pilot-bank-2026.12.2` | `src/lib/pilot/questionBank.ts` |
| Scoring rules | `pilot-rules-2026.12.5` | `src/lib/pilot/scoringRules.ts`, `src/lib/pilot/startingOptions.ts` |
| Report wording | follows the rules version | `src/lib/pilot/reportTemplates.ts` |

Both version strings live in `src/lib/pilot/versions.ts`. Every pilot attempt stores them on its
`Assessment` row (`questionBankVersion`, `scoringAlgorithmVersion`), along with
`aiModelVersion = 'none'`. Every pilot report shows them at the bottom of the starting options and
keeps them in `reportJson.pilot`.

## What the pilot does

- **Default mode, school students only.** New attempts by Class 10 and Class 12 students use the
  pilot flow unless `ASSESSMENT_MODE=ai` is set. The bank is written about school life (classes,
  clubs, school events), so Diploma, UG, PG and working-professional users stay on the AI flow
  until reviewed workplace variants exist (`PILOT_EDUCATION_LEVELS` in `src/lib/assessmentMode.ts`).
  Existing attempts keep the mode they started with: an attempt is a pilot attempt when its
  `questionBankVersion` starts with `pilot-`. Resuming an open AI-mode attempt still needs the
  Gemini key; the start route refuses it without one.
- **No external AI call.** Questions, scoring, starting options and report wording all come from
  code in `src/lib/pilot`. Gemini is not needed or called for pilot attempts.
- **Same answers, same result.** Scoring is a pure function of the stored choices. It does not use
  randomness, the clock or the order the answers arrive in. Tests in
  `src/lib/pilot/pilotScoring.test.ts` check this.

## Questions

- 15 fixed questions, asked in the same order for everyone. 12 are preference questions (choose
  one) and 3 are activity questions: school activities (up to 3), jobs in a group project (up to
  2) and favourite school subjects (A03, up to 2).
- **Subjects count like activities.** Each subject choice points to interests the same way an
  activity does (for example Biology → health and science, Computer science → computers), so
  career options rest on activities **and** subjects, not on personality alone. "Physical
  education or sports" and "None of these stands out" point to no interest on purpose, so every
  student can answer honestly; a test allows only these two to lead to no option. Report reasons
  now say "From the activities and subjects … chose" and "choices that involve…".
- **Only reviewed questions are used.** Each question has `reviewStatus`. A question marked
  `DRAFT` is not shown and is not scored, even if an old answer to it exists.
  > The shipped questions are marked `REVIEWED` so the flow runs end to end, but **no counsellor
  > has reviewed them yet**. Before the live pilot, a counsellor should read every question and
  > choice. Set anything they want changed to `DRAFT`, then bump the bank version.
- **Planning and deadlines are asked about only twice**: a class project (P04) and a club event
  (P10). Only P04 mentions a deadline. Settings rotate between class, club, project, event and
  after-school, never twice in a row. Tests enforce all of this.
- **Optional free text.** Each question allows a short note in the student's own words. The note is
  saved (`QuestionResponse.note`) and shown on the review screen, but **it is never scored**.
  A test checks that adding notes changes nothing.

## Scoring rules (`pilot-rules-2026.12.5`)

1. **Answers.** Only answers to served (reviewed) questions are used. An answer is ignored if it
   names an unknown choice, has duplicate choices or has more choices than allowed. Only the first
   answer per question counts.
2. **Everyday preferences.** Each preference choice carries fixed values from −1 to +1 on five
   axes: `social`, `ideas`, `feeling`, `planning` and `steady`. An axis reading is the mean of the
   chosen values, rounded to 3 decimals.
3. **Framework scores.** Each chosen value becomes one signal for the existing deterministic scorer
   (`scoreBigFive` / `scoreMbti` in `src/services/personalityService.ts`), with weight 1 and
   confidence 1:

   | Axis | Big Five (0..1) | MBTI (−1..1, negative = first letter) |
   |---|---|---|
   | social | EXTRAVERSION = (v+1)/2 | E_I = −v |
   | ideas | OPENNESS = (v+1)/2 | S_N = v |
   | feeling | AGREEABLENESS = (v+1)/2 | T_F = v |
   | planning | CONSCIENTIOUSNESS = (v+1)/2 | J_P = −v |
   | steady | NEUROTICISM = (1−v)/2 | not used |

   The report shows these only in plain words (`src/lib/parentReport.ts`). It never shows type
   codes or trait names.
4. **Planning sentence.** This comes from the planning axis only, so activity interests cannot
   change it. A reading of ≥ 0.5 gives "plans ahead". A reading of ≤ −0.5 gives "as it comes".
   Anything in between gives "a mix".
5. **Starting options** (`src/lib/pilot/startingOptions.ts`, 14 options, each linked to a seeded
   career):
   - **Evidence.** An option gets one point for each activity choice the student picked that
     points to it. A "supporting preference" is a second, weaker key. It applies when the axis the
     work often uses leans the right way by at least 0.25.
   - **Who is eligible.** Only options with at least one activity point can appear. If fewer than 2
     qualify, preference-only options are added. These are marked as weaker leads.
   - **Ties are kept.** Options with identical evidence form one tier. The report shows whole tiers
     until it has at least 2 options, and never more than 3. When a tier has more options than the
     space left, the options are shown in a fixed id order. Options left out from the **top** tier
     are listed as "also just as well supported". Options left out from a **lower** tier are listed
     only as "also supported", because the top option has more evidence. The order in a tier means
     nothing, and the report says so.
   - **Labels.** "Most supported by the answers" is used only when one option clearly has more
     evidence than the rest **and** that evidence includes activities. A lone preferences-only lead
     is labelled "Also supported", never "most". Tied options are labelled "Equally supported — no order". Later ones
     are labelled "Also supported". The old "Closer match" / "Good overlap" labels are not used.
   - **Reasons and action.** Each option has two separate reasons. The first quotes the
     activities the student chose, followed by an "In the job" sentence naming the real part of
     that work those activities connect to (`jobLink`, one per option). The second names an
     everyday preference, and appears only when the answers lean that way. Each option also has
     one action to try this week.
   - **Check next.** Each option has one "Check next" line (`checkNext`) for school students:
     the subjects, courses and entry routes to look up for that work, worded as things to verify
     ("Check which…", "Check whether…"). It never states that the student qualifies, never refers
     to their marks, and is the same for every student who gets that option. Under the options,
     one note says these are things to look up, that requirements differ by state, board and
     college, that the report does not know the student's marks or eligibility, and to confirm with
     the official college or board website or the school counsellor. Older stored reports show no
     check-next lines.
   - **First screen.** The report and the PDF open with a summary (`firstScreenSummary` in
     `src/lib/parentReport.ts`): the two strengths that came through most clearly, the starting
     options with their standing, and one action to try this week. The action comes from the
     "most supported" option, or the first option in fixed order when they are tied, with a note
     that every option has its own task.
   - **Elsewhere in the app.** Pilot suggestions have no similarity score. Their stored
     `matchScore` is only an evidence count, so the dashboard, admin pages, mentor context and CSV
     export show the standing label (`recommendationLabel` in `src/lib/parentReport.ts`), never a
     percentage or "Closer match". Equally supported options are not presented as first/second.
6. **Wording.** Every report sentence is a fixed template. The report states that results reflect
   self-reported preferences, not tested ability.

## Changing the rules

- Changing question wording, choices or their values means bumping `PILOT_QUESTION_BANK_VERSION`.
- Changing anything in steps 1–5 means bumping `PILOT_SCORING_RULES_VERSION`. That includes the
  axis mapping, the thresholds, the option list, the interest tags and the tie handling.
- Add or adjust a test in `src/lib/pilot/pilotScoring.test.ts` for the change. The acceptance case
  must keep passing. In it, two fictional students give identical preference answers but pick
  different activities (canteen sales vs. visual communication). They must get the same planning
  sentence, but different options and actions.

## Not done yet

- **Tamil.** `reportTemplates.ts` has a `ta` slot that is empty on purpose. Students whose
  `preferredLanguage` is `ta` get English, and the report records `requestedLanguage: 'ta'`. To
  switch Tamil on. Until then the web report and the PDF show a visible line near the top saying the
  Tamil version is not available yet. To switch Tamil on:
  1. Get a Tamil translation of the templates, questions and choices, checked by a Tamil-speaking
     reviewer.
  2. Register a Tamil-capable font in `src/services/pdfService.ts`. The current Helvetica cannot
     render Tamil script.
- **Subjects question review.** A03's wording, its choices and which interests each subject
  points to were written by hand. A counsellor should check them with the other questions.
- **Check-next review.** The 14 `checkNext` lines name Indian courses and tests (B.Com, BBA,
  B.Des, B.Sc Nursing, GNM, B.Ed, BA LLB, CLAT…) from general knowledge. A counsellor should
  check them against current state and board rules before the pilot, and they should be
  re-checked each admission year.
- **Specialist review.** The axis values, the 0.25 threshold and the activity→option links were
  written by hand. They are not taken from a validated instrument. The open issues in
  `docs/assessment-method.md` §6 still apply.
- **Bank changes mid-attempt.** The current bank is always the one served. An attempt started on
  an older bank version is finished on the current bank.
- **Review re-pick in the browser.** On the review screen, a fixed-choice answer is changed by
  re-picking its options (never by editing text): the server validates the new choices like a
  first answer and updates the stored choices and the shown text together, keeping the note. This
  was tried end-to-end against a local database on 10 Dec (through the server, not by clicking
  the review screen).

## Pilot feedback: "Which option would you try first, and why?"

Pilot reports (not the public sample) end the starting options with this question. The student
picks one of the options their report showed, or "Not sure yet", and may add a reason (up to
500 characters). It is saved on the report (`tryFirstChoice`, `tryFirstReason`, `tryFirstAt`;
migration `20261211090000_report_try_first`) through `POST /api/report/[id]/try-first`, which
accepts only the report owner and only an option that report showed. Counsellors and admins see
the answer in the admin **Reports** list ("Would try first"). It is never used for scoring.
