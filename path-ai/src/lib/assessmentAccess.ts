import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { blockedPendingGuardianConsent } from '@/lib/guardianConsent';

/** Confirms the signed-in user owns the given assessment. Returns null on any failure. */
export async function requireOwnedAssessment(assessmentId: string) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;

  const assessment = await prisma.assessment.findUnique({ where: { id: assessmentId } });
  if (!assessment || assessment.userId !== userId) return null;

  return { userId, assessment };
}

/** Whether the signed-in owner still needs a guardian's consent before answering. */
export async function ownerNeedsGuardianConsent(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { educationLevel: true, age: true, profile: { select: { guardianConsent: true } } },
  });
  if (!user) return true;
  return blockedPendingGuardianConsent({ ...user, guardianConsent: user.profile?.guardianConsent });
}
