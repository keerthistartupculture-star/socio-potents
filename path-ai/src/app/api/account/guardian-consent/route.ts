import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sessionUserId } from '@/lib/sessionUser';
import { rateLimit, clientKeyFromRequest } from '@/lib/rateLimit';
import { fieldErrorsOf, laterGuardianConsentSchema } from '@/lib/validation';
import { guardianConsentRequired } from '@/lib/guardianConsent';
import { logger } from '@/lib/logger';

// For an account the age rule blocks from starting: records the student's age and, when they
// are under 18 (or in Class 10), the parent/guardian's details and consent.
export async function POST(req: Request) {
  const userId = await sessionUserId();
  if (!userId) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const { allowed } = rateLimit(clientKeyFromRequest(req, `guardian-consent:${userId}`));
  if (!allowed) return NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, educationLevel: true } });
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = laterGuardianConsentSchema({ educationLevel: user.educationLevel, studentEmail: user.email }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please fix the highlighted fields and try again.', fieldErrors: fieldErrorsOf(parsed.error) },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const needed = guardianConsentRequired({ educationLevel: user.educationLevel, age: d.age });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { age: d.age } });
      if (!needed) return;
      const guardian = {
        guardianName: d.guardianName,
        guardianEmail: d.guardianEmail,
        guardianRelation: d.guardianRelation,
        guardianConsent: true,
        guardianConsentAt: new Date(),
      };
      await tx.userProfile.upsert({ where: { userId }, create: { userId, ...guardian }, update: guardian });
      await tx.consentRecord.create({
        data: {
          userId,
          consentType: 'GUARDIAN_MINOR',
          granted: true,
          guardianName: d.guardianName,
          guardianRelation: d.guardianRelation,
        },
      });
    });
  } catch (err) {
    logger.error('Saving guardian consent failed', { userId, error: String(err) });
    return NextResponse.json({ error: 'Could not save this right now. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, guardianConsentRecorded: needed });
}
