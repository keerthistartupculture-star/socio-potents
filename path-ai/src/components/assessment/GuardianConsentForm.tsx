'use client';

import { BASE_PATH } from '@/lib/basePath';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { guardianConsentRequired } from '@/lib/guardianConsent';

/**
 * Shown on the start page instead of "Begin" when the age rule needs a guardian's consent that
 * this account doesn't have yet (accounts made before Class 12 under-18s needed it). The student
 * confirms their age; under 18 (or Class 10), a parent/guardian fills in the rest with them.
 */
export function GuardianConsentForm({ educationLevel, initialAge }: { educationLevel: string; initialAge: number | null }) {
  const router = useRouter();
  const [age, setAge] = useState(initialAge != null ? String(initialAge) : '');
  const [guardianName, setGuardianName] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('');
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ageNum = age.trim() === '' ? null : Number(age);
  // Until an age is typed, show the guardian fields: we assume a minor until told otherwise.
  const needsGuardian = guardianConsentRequired({ educationLevel, age: ageNum });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch(BASE_PATH + '/api/account/guardian-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: ageNum ?? undefined,
          ...(needsGuardian ? { guardianName, guardianEmail, guardianRelation, guardianConsent } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.error ?? 'Could not save. Please try again.');
        return;
      }
      router.refresh();
    } catch {
      setFormError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-labelledby="guardian-gate-heading">
      <div>
        <p id="guardian-gate-heading" className="font-medium">A parent or guardian needs to consent before you start</p>
        <p className="mt-1">
          Students under 18, and all Class 10 students, need a parent or guardian&apos;s consent. If you are 18 or over,
          enter your age and you can start straight away.
        </p>
      </div>
      {formError && <p role="alert" className="text-destructive">{formError}</p>}
      <div>
        <Label htmlFor="gate-age">Your age *</Label>
        <Input id="gate-age" type="number" inputMode="numeric" min={10} max={100} value={age} onChange={(e) => setAge(e.target.value)} />
        {err('age')}
      </div>
      {needsGuardian && (
        <fieldset className="space-y-3">
          <legend className="font-medium">Parent/guardian details</legend>
          <div>
            <Label htmlFor="gate-gname">Guardian&apos;s full name *</Label>
            <Input id="gate-gname" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
            {err('guardianName')}
          </div>
          <div>
            <Label htmlFor="gate-gemail">Guardian&apos;s email (different from yours) *</Label>
            <Input id="gate-gemail" type="email" inputMode="email" value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} />
            {err('guardianEmail')}
          </div>
          <div>
            <Label htmlFor="gate-grel">Relationship to student *</Label>
            <Input id="gate-grel" placeholder="Mother, Father, Guardian" value={guardianRelation} onChange={(e) => setGuardianRelation(e.target.value)} />
            {err('guardianRelation')}
          </div>
          <label className="flex items-start gap-2">
            <input id="gate-gconsent" type="checkbox" className="mt-1 h-4 w-4" checked={guardianConsent} onChange={(e) => setGuardianConsent(e.target.checked)} />
            <span>I am the parent/guardian and I consent to this assessment for my child. *</span>
          </label>
          {err('guardianConsent')}
        </fieldset>
      )}
      <Button type="submit" disabled={saving}>{saving ? 'Saving...' : needsGuardian ? 'Save consent' : 'Save my age'}</Button>
    </form>
  );
}
