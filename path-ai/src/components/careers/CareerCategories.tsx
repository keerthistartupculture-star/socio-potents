'use client';

// Category cards; clicking one opens a pop-up listing only that category's careers, each of which
// expands to its details. Uses the native <dialog>, which handles focus, Escape and the backdrop.
import { useEffect, useRef, useState } from 'react';
import {
  Briefcase, ChevronDown, ChevronRight, Compass, Cpu, FlaskConical, GraduationCap, Landmark, Palette, Scale, Stethoscope, X,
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

function CareerRow({ career }: { career: CareerInfo }) {
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-3 px-5 py-4 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{career.title}</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">{career.description}</span>
          </span>
          <ChevronDown aria-hidden className="mt-1 h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <dl className="grid gap-4 px-5 pb-6 pt-1 sm:grid-cols-2">
          {career.education.length > 0 && <Detail label="What to study">{career.education.join(', then ')}</Detail>}
          {career.skills.length > 0 && <Detail label="Skills you need">{career.skills.join(', ')}</Detail>}
          {career.firstJobs.length > 0 && <Detail label="First jobs">{career.firstJobs.join(', ')}</Detail>}
          {career.growth.length > 0 && <Detail label="How you can grow">{career.growth.join(' → ')}</Detail>}
          {career.workEnvironment && <Detail label="Where you work">{career.workEnvironment}</Detail>}
          {career.challenges && <Detail label="What is hard about it">{career.challenges}</Detail>}
          {career.outlook && <Detail label="Future demand">{career.outlook}</Detail>}
        </dl>
      </details>
    </li>
  );
}

export function CareerCategories({ categories, accentColor }: { categories: CategoryInfo[]; accentColor: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<CategoryInfo | null>(null);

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
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.icon ?? ''] ?? Compass;
          return (
            <li key={cat.id}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen(cat)}
                className="flex h-full w-full items-center gap-4 rounded-xl border-2 border-border bg-card p-5 text-left transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-black" style={{ backgroundColor: accentColor }}>
                  <Icon aria-hidden className="h-5 w-5" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{cat.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {cat.careers.length} {cat.careers.length === 1 ? 'career' : 'careers'}
                  </span>
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={dialogRef}
        aria-labelledby="career-dialog-title"
        onClose={() => setOpen(null)}
        onClick={(e) => {
          // Only the backdrop reports the dialog itself as the target.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-xl bg-card p-0 text-card-foreground shadow-xl backdrop:bg-black/60"
      >
        {open && (
          <div className="flex max-h-[85dvh] flex-col">
            <div className="flex items-center justify-between gap-4 px-5 py-4" style={{ backgroundColor: accentColor }}>
              <h2 id="career-dialog-title" className="font-serif text-xl font-semibold text-black">{open.name} careers</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => dialogRef.current?.close()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-black hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>
            <ul className="divide-y divide-border overflow-y-auto overscroll-contain">
              {open.careers.map((c) => <CareerRow key={c.id} career={c} />)}
            </ul>
          </div>
        )}
      </dialog>
    </>
  );
}
