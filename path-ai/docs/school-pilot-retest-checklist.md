# PATH AI: retest checklist before the LG Group of Schools rollout

Mark each item **Pass**, **Fix needed** or **Blocked** after the retest on the QA environment.
**Hold the school rollout until items 1 and 2 pass.**

| # | Item | Code status | Retest result |
|---|------|-------------|---------------|
| 1 | Answers and reports stay with the right account | Fixed. Checked locally with two accounts | ☐ |
| 2 | Guardian consent by age (Class 10, and Class 12 under 18) | Fixed Dec 10. Checked locally. See [pilot-release-gates.md](pilot-release-gates.md) | ☐ |
| 3 | School report is easy to act on | Fixed. Checked on the sample report and its PDF | ☐ |
| 4 | School and working professional retested separately | Needs QA run | ☐ |
| 5 | Pilot with 30–50 students | Not a code item. Blocked until items 1 and 2 pass | ☐ |

---

## 1. Answers and reports stay with the right account

**What changed:** every page that shows one person's data (the test, the report and the dashboard) now checks
which account is signed in whenever the tab regains focus, comes back from history, or another tab signs in or
out. If it is a different account, the page's content is removed and the user sees *"A different account is
now signed in… Please reopen your test from your dashboard."* If the server rejects a request with 401 or
404, the page runs the same check. The server already refused other accounts' data before this change. The
fix stops an old tab from still *showing* it.

**Retest (two separate QA accounts, same browser):**
- [ ] Sign in as account A and open A's test in tab 1. Answer one question.
- [ ] Open tab 2, sign out, and sign in as account B.
- [ ] Go back to tab 1. It must show "A different account is now signed in" with none of A's questions or answers.
- [ ] Press "Go to my dashboard". It must show B's dashboard, not A's attempt.
- [ ] Repeat with A's **report** page open in tab 1, then with A's **dashboard**.
- [ ] Repeat by signing out only (no new sign-in). Tab 1 must show "You have been signed out".
- [ ] Check B's attempt has none of A's answers, and A's attempt still has all of A's answers.

## 2. Class 10 guardian requirement upfront

**What changed:** the first sign-up screen now explains, before any typing, that Class 10 students need a
parent or guardian's full name, email (different from the student's), relationship and consent.

**Retest:**
- [ ] The notice is visible at the top of step 1 of sign-up, on a phone and on a laptop.
- [ ] Choose Class 10 on step 2. The guardian section appears, and sign-up is refused without all four items.
- [ ] Complete sign-up with an approved QA guardian profile, then start the test.
- [ ] Note for QA: Google sign-in (if switched on) skips this form. Keep it off for the school rollout, or test it separately.

## 3. School report is easy to act on

**What changed (applies to new reports; reports made earlier keep their old layout):**
- **MBTI in plain English** (Class 12, college and professional reports): a card explains what MBTI is and what
  each of the four letters means in everyday words. It also says when a letter was close to the middle.
- **Linked to what the student said:** "Why *[top career]* came up" quotes a short line from the student's own
  answers and explains the link. The quote is only used if it is the student's exact words, and answers about
  feelings, family, health or money are never quoted. If no answer fits, the quote is left out.
- **One thing to try this week:** one small task with an example from a class, project or club (or from work
  for professionals).
- All three also appear in the PDF.

**Retest:**
- [ ] On a new Class 12 report, the MBTI card is readable by a student without help.
- [ ] The quoted line really appears in that student's answers.
- [ ] The "this week" task is specific and doable within a week.
- [ ] A Class 10 report has no MBTI card, and its "next step" is addressed to the parent.

## 4. Retest school and working professional separately

Run once with a **school** account (Class 10, then Class 12) and once with a **working professional** account.

| Check | School | Professional |
|---|---|---|
| Answers save after each question | ☐ | ☐ |
| Test resumes after closing the tab mid-way | ☐ | ☐ |
| Edits on the review screen stick after Submit | ☐ | ☐ |
| Correct report opens (school vs work wording) | ☐ | ☐ |
| **PDF downloads and opens** (still unverified on QA) | ☐ | ☐ |
| Payment appears? (The app has no payment step in its code. Note it if one appears anywhere.) | ☐ | ☐ |

Already verified: the College QA account finished all 16 questions and got its report without payment.
Resume and answer editing worked.

## 5. Pilot before opening to 10,000 students

- [ ] Confirm the school's enrolment and guardian-consent process with LG Group of Schools.
- [ ] Pilot with 30–50 students on the devices they normally use.
- [ ] Check completion rate, whether students understand the report, and whether they know their next step.
- [ ] Test a larger batch, then open to the remaining students.
