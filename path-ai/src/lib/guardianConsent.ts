// Who needs a parent/guardian's consent before starting the assessment. One rule, used by the
// sign-up form, the sign-up API, the start page and the start API, so they can never disagree.
//
//  - Class 10: always (the upfront Class 10 notice stays as it was).
//  - Anyone whose age is known and under 18, whatever their education level.
//  - Class 12 with no age on record (accounts made before age was required): most Class 12
//    students are 17, so we assume a minor until they give an age of 18 or more.
// Sign-up now requires an age for Class 10 and Class 12, so the last case only applies to
// older accounts.

export const ADULT_AGE = 18;

export type SchoolLevel = 'CLASS_10' | 'CLASS_12';

export function isSchoolLevel(level: string): level is SchoolLevel {
  return level === 'CLASS_10' || level === 'CLASS_12';
}

export function guardianConsentRequired(p: { educationLevel: string; age?: number | null }): boolean {
  if (p.educationLevel === 'CLASS_10') return true;
  if (typeof p.age === 'number') return p.age < ADULT_AGE;
  return p.educationLevel === 'CLASS_12';
}

/** True when this account must not start (or continue) an attempt yet. */
export function blockedPendingGuardianConsent(p: {
  educationLevel: string;
  age?: number | null;
  guardianConsent?: boolean | null;
}): boolean {
  return guardianConsentRequired(p) && !p.guardianConsent;
}

export const GUARDIAN_CONSENT_BLOCK_MESSAGE =
  "A parent or guardian needs to give consent before you can start, because you are under 18 (or in Class 10). Ask them to fill in the form on this page with you.";
