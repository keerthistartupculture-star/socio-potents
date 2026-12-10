# School pilot release gates: status

Updated 10 Dec 2026 (gate 1 fix live). **No school links go out until gates 1 and 2 are marked Pass on the QA
environment.** Local evidence below used fictional `@example.test` profiles on a local database
only.

| Gate | Status | Why |
|---|---|---|
| 1. Guardian consent by age | **Not yet Pass.** Fixed and live since 10 Dec; QA account retest pending | The old rule asked only Class 10 for a guardian. The fix is live (see "Live check" below), but the sign-up and start flows haven't been run with approved QA accounts on the live site. |
| 2. Shared device, two accounts | **Not yet Pass.** Passes locally; QA retest pending | The code fix exists and works locally. It hasn't been retested with the approved QA accounts on QA. |
| 3. Pilot (one school, 30–50 students) | **Blocked** | Waits for gates 1 and 2 to pass, and for the school's approval. |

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
| PDF route | Code returns 404 unless `report.userId` is the signed-in user (code review; not run against a real report of another account) |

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
