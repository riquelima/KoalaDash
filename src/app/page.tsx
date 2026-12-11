import React from "react";
import { KoalaDashApp } from "@/components/koaladash/KoalaDashApp";
import { getServerSession } from "@/lib/server/auth";
import { I18nProvider } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession();
  return (
    <I18nProvider>
      <KoalaDashApp
        initialSession={
          session ? { email: session.email, role: session.role } : null
        }
      />
    </I18nProvider>
  );
}
