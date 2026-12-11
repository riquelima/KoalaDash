import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { IosViewportLock } from "@/components/koaladash/IosViewportLock";
import "./globals.css";

const instrumentSans = localFont({
  src: "./fonts/instrument-sans.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-instrument-sans",
  display: "swap",
});

const wixMadefor = localFont({
  src: "./fonts/wix-madefor.woff2",
  weight: "600 800",
  style: "normal",
  variable: "--font-wix-madefor",
  display: "swap",
});

const splineMono = localFont({
  src: "./fonts/spline-mono.woff2",
  weight: "500 600",
  style: "normal",
  variable: "--font-spline-mono",
  display: "swap",
});

const SITE_DESCRIPTION =
  "Live schedule, cleaners, payments and alerts for cleaning companies that use Booking Koala.";

const siteUrl = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3060")
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "KoalaDash",
  description: SITE_DESCRIPTION,
  applicationName: "KoalaDash",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "KoalaDash",
    title: "KoalaDash",
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_US",
    images: [
      {
        url: "/brand/koaladashprevia.png",
        width: 1200,
        height: 557,
        alt: "KoalaDash",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KoalaDash",
    description: SITE_DESCRIPTION,
    images: ["/brand/koaladashprevia.png"],
  },
  appleWebApp: {
    capable: true,
    title: "KoalaDash",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#071f19",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSans.variable} ${wixMadefor.variable} ${splineMono.variable}`}
    >
      <body className="antialiased selection:bg-[#e8a33d]/30">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('kd_theme')==='light'){document.documentElement.dataset.theme='light'}}catch(e){}",
          }}
        />
        <IosViewportLock />
        {children}
      </body>
    </html>
  );
}
