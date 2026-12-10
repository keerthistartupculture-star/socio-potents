import { describe, it, expect } from 'vitest';
import { blockedPendingGuardianConsent, guardianConsentRequired } from './guardianConsent';
import { fieldErrorsOf, laterGuardianConsentSchema, registerSchema } from './validation';

// Fictional QA profiles only.
const base = {
  name: 'Test Student',
  email: 'student.qa@example.com',
  password: 'supersecure1',
  consents: { dataProcessing: true },
};
const guardian = {
  guardianName: 'Test Guardian',
  guardianEmail: 'guardian.qa@example.com',
  guardianRelation: 'Mother',
};

describe('guardianConsentRequired', () => {
  it('Class 10 always needs a guardian, at any age', () => {
    expect(guardianConsentRequired({ educationLevel: 'CLASS_10', age: 15 })).toBe(true);
    expect(guardianConsentRequired({ educationLevel: 'CLASS_10', age: 18 })).toBe(true);
    expect(guardianConsentRequired({ educationLevel: 'CLASS_10', age: null })).toBe(true);
  });
  it('Class 12: 17 needs a guardian, 18 does not, blank age is treated as a minor', () => {
    expect(guardianConsentRequired({ educationLevel: 'CLASS_12', age: 17 })).toBe(true);
    expect(guardianConsentRequired({ educationLevel: 'CLASS_12', age: 18 })).toBe(false);
    expect(guardianConsentRequired({ educationLevel: 'CLASS_12', age: null })).toBe(true);
  });
  it('any level under 18 needs a guardian; adults and unknown-age college students do not', () => {
    expect(guardianConsentRequired({ educationLevel: 'DIPLOMA', age: 16 })).toBe(true);
    expect(guardianConsentRequired({ educationLevel: 'UNDERGRADUATE', age: 19 })).toBe(false);
    expect(guardianConsentRequired({ educationLevel: 'UNDERGRADUATE', age: null })).toBe(false);
  });
  it('blocks starting only while consent is missing', () => {
    expect(blockedPendingGuardianConsent({ educationLevel: 'CLASS_12', age: 17, guardianConsent: false })).toBe(true);
    expect(blockedPendingGuardianConsent({ educationLevel: 'CLASS_12', age: 17, guardianConsent: true })).toBe(false);
    expect(blockedPendingGuardianConsent({ educationLevel: 'CLASS_12', age: 18, guardianConsent: false })).toBe(false);
  });
});

describe('sign-up: Class 12 age rule', () => {
  it('17-year-old in Class 12 cannot sign up without guardian consent', () => {
    const r = registerSchema.safeParse({ ...base, educationLevel: 'CLASS_12', age: 17 });
    expect(r.success).toBe(false);
    const e = fieldErrorsOf(r.error!);
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['guardianName', 'guardianEmail', 'guardianRelation', 'consents.guardianMinor']));
  });
  it('17-year-old in Class 12 can sign up with guardian details and consent', () => {
    const r = registerSchema.safeParse({ ...base, ...guardian, educationLevel: 'CLASS_12', age: 17, consents: { dataProcessing: true, guardianMinor: true } });
    expect(r.success).toBe(true);
  });
  it('18-year-old in Class 12 signs up normally with no guardian', () => {
    expect(registerSchema.safeParse({ ...base, educationLevel: 'CLASS_12', age: 18 }).success).toBe(true);
  });
  it('Class 12 with a blank age is asked for an age', () => {
    const r = registerSchema.safeParse({ ...base, educationLevel: 'CLASS_12' });
    expect(r.success).toBe(false);
    expect(fieldErrorsOf(r.error!).age).toMatch(/enter your age/);
  });
  it('Class 10 with a blank age is asked for an age; Class 10 at 15 still needs a guardian', () => {
    expect(fieldErrorsOf(registerSchema.safeParse({ ...base, educationLevel: 'CLASS_10' }).error!).age).toBeDefined();
    const r = registerSchema.safeParse({ ...base, educationLevel: 'CLASS_10', age: 15 });
    expect(fieldErrorsOf(r.error!)['consents.guardianMinor']).toBeDefined();
  });
  it('a college student may still leave age blank', () => {
    expect(registerSchema.safeParse({ ...base, educationLevel: 'UNDERGRADUATE' }).success).toBe(true);
  });
});

describe('guardian consent after sign-up (older accounts)', () => {
  const schema = laterGuardianConsentSchema({ educationLevel: 'CLASS_12', studentEmail: base.email });
  it('18 or over: age alone is enough', () => {
    expect(schema.safeParse({ age: 18 }).success).toBe(true);
  });
  it('17: guardian details and tick are required', () => {
    expect(schema.safeParse({ age: 17 }).success).toBe(false);
    expect(schema.safeParse({ age: 17, ...guardian, guardianConsent: true }).success).toBe(true);
  });
  it("guardian email can't be the student's", () => {
    const r = schema.safeParse({ age: 17, ...guardian, guardianEmail: base.email, guardianConsent: true });
    expect(fieldErrorsOf(r.error!).guardianEmail).toMatch(/different/);
  });
  it('blank age is refused', () => {
    expect(fieldErrorsOf(schema.safeParse({}).error!).age).toBeDefined();
  });
});
