import { prisma } from '@/lib/prisma';
import { CareerCategories } from '@/components/careers/CareerCategories';
import { DotGridBackground, BlobAccent } from '@/components/marketing/BackgroundVectors';
import { getBranding } from '@/lib/branding';

const asStrings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export default async function CareersPage() {
  const [branding, categories] = await Promise.all([
    getBranding(),
    prisma.careerCategory.findMany({
      where: { careers: { some: { isActive: true } } },
      include: { careers: { where: { isActive: true }, orderBy: { title: 'asc' } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-white">
        <DotGridBackground className="absolute inset-0 h-full w-full text-muted-foreground/30" />
        <BlobAccent flip className="pointer-events-none absolute -right-24 -top-24 h-[360px] w-[360px] opacity-[0.07]" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-14">
          <span
            className="inline-block rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-black"
            style={{ backgroundColor: branding.primaryColor }}
          >
            Career Database
          </span>
          <h1 className="mt-4 text-3xl font-bold">Explore Careers</h1>
          <p className="mt-2 text-muted-foreground">Click any career to see its details.</p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-12">
        <CareerCategories
          accentColor={branding.primaryColor}
          categories={categories.map((cat) => ({
            id: cat.id,
            name: cat.name,
            icon: cat.icon,
            careers: cat.careers.map((c) => ({
              id: c.id,
              title: c.title,
              description: c.description,
              skills: c.skillsRequired,
              education: asStrings(c.educationPathway),
              firstJobs: c.entryLevelRoles,
              growth: c.growthPath,
              workEnvironment: c.workEnvironment,
              challenges: c.challenges,
              outlook: c.futureOutlook,
            })),
          }))}
        />
      </div>
    </div>
  );
}
