import React from "react";
import { BrandMarkIcon } from "@/components/koaladash/BrandLogo";

export const metadata = {
  title: "Terms of Service · KoalaDash",
  description: "The terms for using KoalaDash.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="kd-headline text-[var(--kd-ink)]">{title}</h2>
      <div className="kd-body-sm text-[var(--kd-muted)] leading-relaxed flex flex-col gap-1.5">
        {children}
      </div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <main className="min-h-[100dvh] w-full overflow-y-auto bg-[var(--kd-bg)] text-[var(--kd-ink)] px-4 py-8">
      <div className="w-full max-w-[640px] mx-auto flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <BrandMarkIcon className="w-11 h-11 rounded-xl" />
          <div>
            <h1 className="kd-display">Terms of Service</h1>
            <p className="kd-body-sm text-[var(--kd-muted)]">KoalaDash · last updated December 2026</p>
          </div>
        </header>

        <div className="kd-glass-card p-6 flex flex-col gap-5">
          <Section title="1. The service">
            <p>
              KoalaDash is a dashboard for cleaning companies that use Booking
              Koala. It reads your company inbox (with your permission) and shows
              your schedule, payments and alerts.
            </p>
          </Section>

          <Section title="2. Your account">
            <p>
              You sign in with Google and are responsible for the activity in your
              workspace. Keep access to your Google account secure. The 7-day free
              trial can be extended or blocked by the service administrator.
            </p>
          </Section>

          <Section title="3. Acceptable use">
            <p>
              Use KoalaDash only for your own business data, with the permission of
              the e-mail account you connect. Do not attempt to access another
              workspace, disrupt the service, or use it for anything unlawful.
            </p>
          </Section>

          <Section title="4. Data and privacy">
            <p>
              How we handle your data is described in our{" "}
              <a className="underline text-[var(--kd-bright)]" href="/privacy">
                Privacy Policy
              </a>
              .
            </p>
          </Section>

          <Section title="5. Availability and warranty">
            <p>
              The service is provided &quot;as is&quot;. Booking Koala, Square,
              Venmo, Zelle and Google are third-party services and can change at
              any time; we are not responsible for their availability or content.
            </p>
          </Section>

          <Section title="6. Contact">
            <p>
              Questions about these terms:{" "}
              <a className="underline text-[var(--kd-bright)]" href="mailto:hello@koaladash.app">
                hello@koaladash.app
              </a>
            </p>
          </Section>
        </div>

        <a className="kd-label text-[var(--kd-bright)] text-center" href="/">
          ← Back to KoalaDash
        </a>
      </div>
    </main>
  );
}
