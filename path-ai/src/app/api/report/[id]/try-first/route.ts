import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { tryFirstSchema } from '@/lib/validation';
import { rateLimit, clientKeyFromRequest } from '@/lib/rateLimit';

/** Pilot feedback: the student says which starting option they would try first, and why. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const { allowed } = rateLimit(clientKeyFromRequest(req, `report-try-first:${userId}`));
  if (!allowed) return NextResponse.json({ error: 'Too many requests. Please wait a moment and save again.' }, { status: 429 });

  const report = await prisma.report.findUnique({ where: { id: params.id } });
  if (!report || report.userId !== userId) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

  const parsed = tryFirstSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Please choose one option before saving.' }, { status: 400 });

  // Only the options this report actually showed (or "not sure yet") can be chosen.
  const pilot = (report.reportJson as { pilot?: { startingOptions?: { title: string }[] } } | null)?.pilot;
  const titles = (pilot?.startingOptions ?? []).map((o) => o.title);
  if (parsed.data.choice !== 'NOT_SURE' && !titles.includes(parsed.data.choice)) {
    return NextResponse.json({ error: 'Please choose one of the options shown in your report.' }, { status: 400 });
  }

  const updated = await prisma.report.update({
    where: { id: report.id },
    data: { tryFirstChoice: parsed.data.choice, tryFirstReason: parsed.data.reason || null, tryFirstAt: new Date() },
  });
  return NextResponse.json({ saved: true, choice: updated.tryFirstChoice, reason: updated.tryFirstReason });
}
