import React from "react";
import { BrandMarkIcon } from "@/components/koaladash/BrandLogo";

export const metadata = {
  title: "Privacy Policy · KoalaDash",
  description: "How KoalaDash collects, uses and protects your data.",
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

export default function PrivacyPage() {
  return (
    <main className="min-h-[100dvh] w-full overflow-y-auto bg-[var(--kd-bg)] text-[var(--kd-ink)] px-4 py-8">
      <div className="w-full max-w-[640px] mx-auto flex flex-col gap-5">
        <header className="flex items-center gap-3">
          <BrandMarkIcon className="w-11 h-11 rounded-xl" />
          <div>
            <h1 className="kd-display">Privacy Policy</h1>
            <p className="kd-body-sm text-[var(--kd-muted)]">KoalaDash · last updated December 2026</p>
          </div>
        </header>

        <div className="kd-glass-card p-6 flex flex-col gap-5">
          <Section title="What we collect">
            <p>
              When you sign in with Google we receive your Google account e-mail,
              display name and profile photo. With your permission we read your
              Gmail inbox (read-only) to find Booking Koala, Square, Venmo and
              Zelle messages and turn them into your cleaning schedule, alerts and
              payment records.
            </p>
            <p>
              We also store the settings you change in the app (recurring
              clients, team names, hidden bookings, confirmations) and basic usage
              events such as which tab you opened or which link you tapped.
            </p>
          </Section>

          <Section title="How we use it">
            <p>
              Only to run the product for you: showing your schedule, payments,
              alerts and statistics, and sending notifications you asked for. We
              never sell your data, show ads, or use your Gmail content to train
              AI models or for any purpose unrelated to the app.
            </p>
          </Section>

          <Section title="Google API data">
            <p>
              KoalaDash&apos;s use and transfer of information received from
              Google APIs to any other app will adhere to the{" "}
              <a
                className="underline text-[var(--kd-bright)]"
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
            <p>
              Gmail access is read-only. We do not send, delete or modify your
              e-mails.
            </p>
          </Section>

          <Section title="Storage and retention">
            <p>
              Data is stored in your workspace on Supabase. Parsed e-mail data is
              kept for about 50 days and then pruned automatically. OAuth tokens
              are stored server-side and only used to read your inbox.
            </p>
          </Section>

          <Section title="Your controls">
            <p>
              You can disconnect Gmail at any time in Settings → Disconnect, and
              you can revoke access in your Google account at
              myaccount.google.com/permissions. To delete your workspace data,
              contact us.
            </p>
          </Section>

          <Section title="Contact">
            <p>
              Questions about this policy or your data:{" "}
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
