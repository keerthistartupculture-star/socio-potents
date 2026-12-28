import Link from 'next/link';
import { buttonClasses } from '@/components/ui/Button';
import { TryItDemo } from '@/components/marketing/TryItDemo';
import { getBranding } from '@/lib/branding';

export default async function HowItWorksPage() {
  const branding = await getBranding();

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:py-20">
      <h1 className="text-balance font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Come, check how it works</h1>
      <p className="mt-4 text-lg text-muted-foreground">Tap an answer and see what happens to it.</p>

      <div className="mt-10">
        <TryItDemo accentColor={branding.primaryColor} />
      </div>

      <p className="mt-10 text-sm text-muted-foreground">
        This is only an example. Your real report looks at all your answers together, about 15 questions in 10–15 minutes.
      </p>
      <Link
        href="/register"
        className={buttonClasses({ size: 'lg', className: 'mt-6 w-full font-semibold text-black hover:brightness-95 sm:w-auto' })}
        style={{ backgroundColor: branding.primaryColor }}
      >
        Try it for real
      </Link>
    </div>
  );
}
