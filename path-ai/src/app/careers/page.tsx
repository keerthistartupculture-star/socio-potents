import { prisma } from '@/lib/prisma';
import { CareerCategories } from '@/components/careers/CareerCategories';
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
    <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
      <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">Explore careers</h1>
      <p className="mt-4 text-lg text-muted-foreground">Pick a category to see its careers and what each one involves.</p>
      <div className="mt-10">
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
