'use client';

// Career cards grouped by category; clicking a card opens a pop-up with that career's details.
// Uses the native <dialog>, which handles focus, Escape and the backdrop.
import { useEffect, useRef, useState } from 'react';
import {
  Briefcase, Compass, Cpu, FlaskConical, GraduationCap, Landmark, Palette, Scale, Stethoscope, X,
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, typeof Compass> = {
  cpu: Cpu,
  briefcase: Briefcase,
  palette: Palette,
  flask: FlaskConical,
  stethoscope: Stethoscope,
  scale: Scale,
  'graduation-cap': GraduationCap,
  landmark: Landmark,
};

export interface CareerInfo {
  id: string;
  title: string;
  description: string;
  skills: string[];
  education: string[];
  firstJobs: string[];
  growth: string[];
  workEnvironment: string | null;
  challenges: string | null;
  outlook: string | null;
}

export interface CategoryInfo {
  id: string;
  name: string;
  icon: string | null;
  careers: CareerInfo[];
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

export function CareerCategories({ categories, accentColor }: { categories: CategoryInfo[]; accentColor: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<{ career: CareerInfo; category: string } | null>(null);
  const career = open?.career;

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.showModal();
    // Keep the page behind from scrolling while the pop-up is open.
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <div className="space-y-10">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.icon ?? ''] ?? Compass;
          return (
            <section key={cat.id} aria-labelledby={`category-${cat.id}`}>
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-black" style={{ backgroundColor: accentColor }}>
                  <Icon aria-hidden className="h-5 w-5" strokeWidth={2.25} />
                </span>
                <h2 id={`category-${cat.id}`} className="text-xl font-semibold">{cat.name}</h2>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cat.careers.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => setOpen({ career: c, category: cat.name })}
                      className="flex h-full w-full flex-col items-start rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
                    >
                      <span className="font-semibold leading-tight">{c.title}</span>
                      <span className="mt-2 line-clamp-3 text-sm text-muted-foreground">{c.description}</span>
                      <span className="mt-3 flex flex-wrap gap-1">
                        {c.skills.slice(0, 3).map((s) => (
                          <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{s}</span>
                        ))}
                      </span>
                      <span className="mt-auto pt-3 text-sm font-medium underline underline-offset-4">View details</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="career-dialog-title"
        onClose={(e) => {
          // "close" fires late: if another career was opened meanwhile, keep it.
          if (!e.currentTarget.open) setOpen(null);
        }}
        onClick={(e) => {
          // Only the backdrop reports the dialog itself as the target.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl bg-card p-0 text-card-foreground shadow-xl backdrop:bg-black/60"
      >
        {career && (
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-start justify-between gap-4 px-5 py-4 text-black" style={{ backgroundColor: accentColor }}>
              <div className="min-w-0">
                <p className="text-sm">{open?.category}</p>
                <h2 id="career-dialog-title" className="font-serif text-2xl font-semibold leading-tight">{career.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => dialogRef.current?.close()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain px-5 py-5">
              <p>{career.description}</p>
              <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                {career.education.length > 0 && <Detail label="What to study">{career.education.join(', then ')}</Detail>}
                {career.skills.length > 0 && <Detail label="Skills you need">{career.skills.join(', ')}</Detail>}
                {career.firstJobs.length > 0 && <Detail label="First jobs">{career.firstJobs.join(', ')}</Detail>}
                {career.growth.length > 0 && <Detail label="How you can grow">{career.growth.join(' → ')}</Detail>}
                {career.workEnvironment && <Detail label="Where you work">{career.workEnvironment}</Detail>}
                {career.challenges && <Detail label="What is hard about it">{career.challenges}</Detail>}
                {career.outlook && <Detail label="Future demand">{career.outlook}</Detail>}
              </dl>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
