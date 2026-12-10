# School pilot release gates: status

Updated 10 Dec 2026 (gate 1 fix and fixed-choice pilot flow both live). **No school links go out until gates 1 and 2 are marked Pass on the QA
environment.** Local evidence below used fictional `@example.test` profiles on a local database
only.

| Gate | Status | Why |
|---|---|---|
| 1. Guardian consent by age | **Not yet Pass.** Fixed and live since 10 Dec; QA account retest pending | The old rule asked only Class 10 for a guardian. The fix is live (see "Live check" below), but the sign-up and start flows haven't been run with approved QA accounts on the live site. |
| 2. Shared device, two accounts | **Not yet Pass.** Passes locally; QA retest pending | The code fix exists and works locally. It hasn't been retested with the approved QA accounts on QA. |
| 3. Pilot (one school, 30–50 students) | **Blocked** | Waits for gates 1 and 2 to pass, and for the school's approval. |

The fixed-choice pilot flow (no AI call) is **live** for new Class 10 and Class 12 attempts. See
["Pilot flow"](#pilot-flow-fixed-choice-questions-and-template-report) below.

---

## Gate 1: guardian consent by age

**What was wrong:** the sign-up copy said *"Class 12, college students and working professionals
can skip this"*, and the code only checked whether the student was in Class 10. Age was optional and
nothing used it.

**The rule now** (one place: `src/lib/guardianConsent.ts`, used by the sign-up form, sign-up
API, start page and start API):

| Profile | Guardian consent needed? |
|---|---|
| Class 10, any age | Yes (the upfront Class 10 notice is unchanged) |
| Class 12, age 17 | Yes |
| Class 12, age 18 or over | No |
| Class 12, age left blank at sign-up | Sign-up refused: *"Please enter your age. School students under 18 need a parent or guardian to consent."* |
| Class 12 account with no age on record (made before this change) | Treated as under 18 until an age is given |
| Any level, age under 18 | Yes |
| College or professional, age blank | No (age stays optional for them) |

**Server enforcement:** `POST /api/assessment/start` returns 403 `GUARDIAN_CONSENT_REQUIRED` for
any account that needs a guardian and has no recorded consent. Demo mode is included. Answers are
refused the same way, and an attempt page opened earlier redirects to the start page.

**Accounts created before the change:** instead of "Begin", the start page shows a form. The
student enters their age. If they are under 18, a guardian fills in their name, email and
relationship, and ticks the consent box. This is stored as a `GUARDIAN_MINOR` consent record. If
the student is 18 or over, saving the age is enough and "Begin" appears.

**Local evidence (10 Dec, fictional profiles):**

| Check | Result |
|---|---|
| Class 12, age 17, no guardian → sign-up | 400: guardian name, email, relationship and consent required ✅ |
| Class 12, age 17, guardian and consent → sign-up, then start | 200, attempt started ✅ |
| Class 12, age 18, no guardian → sign-up, then start | 200, attempt started ✅ |
| Class 12, blank age → sign-up | 400: age required ✅ |
| Older Class 12 account, age 17, no consent → start | 403 `GUARDIAN_CONSENT_REQUIRED` ✅ |
| Older Class 12 account, blank age → start | 403 `GUARDIAN_CONSENT_REQUIRED` ✅ |
| Same account → guardian form without guardian details | 400, all four guardian fields flagged ✅ |
| Same account → guardian form completed, then start | 200, attempt started ✅ |
| Older blank-age account → start page → enter 18 → Save | "Begin Assessment" appears ✅ |
| Sign-up page notice | Reads *"Class 10 student, or under 18? Sign up with a parent or guardian."* ✅ |
| Unit tests (`src/lib/guardianConsent.test.ts` + existing) | 129/129 pass, typecheck clean ✅ |

**Live check (10 Dec, read-only, no accounts created):** the live site builds from
`keerthistartupculture-star/socio-potents` (`main`, `path-ai/` folder), not this repository. The fix
went there as pull request #4 (merge `187cadb`). On `sociopotents.in/path-ai/register` the notice
now reads *"Class 10 student, or under 18? Sign up with a parent or guardian."*, the old "Class 12…
can skip this" line is gone, and the age field reads "Age (required for school students)". The new
consent endpoint answers 401 "Please sign in." (it returned 404 before the deploy).

**QA retest to mark Pass** (on the live site, approved synthetic profiles):
- [ ] Class 12, age 17: sign-up is refused without guardian details. With them, the test starts.
- [ ] Class 12, age 18: sign-up and start with no guardian step.
- [ ] Class 12, age blank: sign-up asks for an age and returns to step 1.
- [ ] Class 10 notice still shows at the top of step 1, on a phone and a laptop.
- [ ] An existing Class 12 QA account with no age: start page shows the consent form, not "Begin".
- [ ] Google sign-in stays **off** for the pilot. It creates accounts without this form.

**Still open (not changed here):** the guardian is never contacted, so the consent tick isn't
verified. The age is self-reported. Reports for under-18 Class 12 students are still written to
the student, not the parent. These are decisions for the school and the team.

## Gate 2: shared device

**Code:** pages that show one person's data (attempt, report, dashboard) are wrapped in
`AccountGuard`. When the tab regains focus, is restored from history, or another tab signs in or
out, the guard compares the signed-in account with the page's owner. If they differ, the content is
removed and the page says *"A different account is now signed in… Please reopen your test from your
dashboard."* Every attempt, answer, report and PDF route also checks ownership on the server.

**Local evidence (10 Dec):**

| Check | Result |
|---|---|
| Tab 1: account A's dashboard. Tab 2: sign out, sign in as B. Back to tab 1 | Tab 1 shows "A different account is now signed in" and none of A's content ✅ |
| Signed in as B, request A's attempt question / submit an answer | 404 / 404 ✅ |
| Signed in as B, open A's finished report and its PDF | 404 / 404 ✅ (tested against a real READY report) |

**QA retest to mark Pass:** run section 1 of
[school-pilot-retest-checklist.md](school-pilot-retest-checklist.md) with two approved QA
accounts on one device: attempt, report **and PDF** tabs, sign-out-only, and a check that each
account's answers stayed separate. Earlier QA saw stale state. Student data exposure was never
established, and the server never served one account's data to another.

## Gate 3: pilot

Blocked until gates 1 and 2 are Pass and the school approves. Then: one school, 30–50 students, on
the devices they actually use. Measure completion, drop-off, time per question (School transitions
took 5–7 s in QA), whether the report makes sense, and whether each student can name a next step.
The College account has a 90-day retake wait, so recurring QA needs fresh approved profiles or a
staging reset.

## Pilot flow: fixed-choice questions and template report

**Live on `sociopotents.in/path-ai` since 10 Dec** (socio-potents pull request #6, merge
`e45cc0e`; Path-AI pull request #5, merge `e3204a6`). New Class 10 and Class 12 attempts get 14
reviewed fixed-choice questions, scored by versioned rules (now `pilot-rules-2026.12.3`), and a report
built only from templates. No AI call. College students and professionals keep the AI
conversation. An attempt started before the deploy continues in its original mode.

**Rollback:** set `ASSESSMENT_MODE=ai` in Render's environment settings. Everyone gets the AI
conversation again, with no code change.

**Database:** migration `20261210090000_pilot_structured_answers` ran on the live database at
start-up. It adds three optional columns to `question_responses` (`bankItemId`, `choiceIds`,
`note`). Existing answers and reports are unchanged. The seed updated the wording of four AI
questions in place, to cut down repeated deadline questions.

**Checklist status:**

| Item | Status |
|---|---|
| Fewer planning/deadline questions; varied school examples | Done: two planning questions, the rest across classes, clubs, projects and events. A test enforces both. |
| "Answer saved" shown after a save succeeds | Done. Shown with the next question; no added delay. |
| Time per question on school devices | **Not measured.** About 0.2 s per answer locally. |
| 2–3 starting options instead of "Closer match" | Done |
| A reason from the student's own answers, plus one action to try this week | Done |
| "Self-reported preferences, not tested ability" | Done |
| Ties kept when the evidence doesn't separate options | Done: "Equally supported — no order". A preferences-only lead is never "most supported". |
| Same answers give the same result; free text never scored | Done, covered by tests |
| Acceptance example (same planning answers, canteen sales vs visual design) | Done, covered by tests: same planning sentence, different options and actions |
| Answers can be changed on review | Done: the student chooses again from the list. The optional note is kept. |
| Tamil and English templates | **English only.** Tamil requests show English with a visible note. The Tamil text still needs writing and review. |
| College PDF check, fresh Professional run | **Open** (QA) |
| Optional DeepSeek wording experiment | Not started (separate from the pilot) |

**Local evidence (10 Dec, fictional profiles, local database):** typecheck clean, 158/158 tests
pass. A Class 12 run answered all 14 questions (all saved, 0.2 s average). It then changed answer 1
on review, submitted and got a report and a valid PDF. Wrong edits were refused: too many choices,
an option not on the list, and text typed over a choice. Edits after Submit were refused. The
dashboard showed "Equally supported options" with no percentages. Three pairs of simultaneous
answers all saved. A Class 10 account with guardian consent got the pilot; an undergraduate got the
AI conversation. The server log showed no AI call.

**Live check (10 Dec, read-only, no accounts created):** the public sample report
(`/path-ai/report/sample`) is now built by the pilot rules. It shows "Most supported by the
answers" and "not tested ability", and no "Closer match".

**QA retest on the live site** (approved synthetic profiles, on the phones students use):
- [ ] Class 12 or Class 10: 14 tap-to-choose questions, each followed by "Answer saved".
- [ ] Note the time each question takes to load.
- [ ] On review, change one answer by choosing again. It saves.
- [ ] Submit. The report shows 2–3 options, each with a reason and one thing to try this week. The PDF downloads and is readable.
- [ ] Dashboard shows standing labels ("Equally supported", "Most supported"), not percentages.
- [ ] A College or Professional account still gets the AI conversation.
