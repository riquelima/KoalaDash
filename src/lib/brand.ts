// Central brand and integration settings for this KoalaDash deployment.
// Change these values (or the NEXT_PUBLIC_* environment variables) to white-label
// the app for another cleaning company without touching the UI code.

export const APP_NAME = "KoalaDash";

export const COMPANY_NAME =
  process.env.NEXT_PUBLIC_COMPANY_NAME?.trim() || "KoalaDash";

// Base URL of the company's Booking Koala admin, used by the reschedule links.
// Example: https://mycompany.bookingkoala.com
export const BOOKING_KOALA_ADMIN_URL = (
  process.env.NEXT_PUBLIC_BOOKING_KOALA_ADMIN_URL?.trim() ||
  "https://app.bookingkoala.com"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "hello@koaladash.app";

// Digits only, with country code. Used by the trial lock contact button.
export const WHATSAPP_CONTACT =
  process.env.NEXT_PUBLIC_WHATSAPP_CONTACT?.trim() || "5571999088651";

export function whatsAppLink(message: string): string {
  return `https://wa.me/${WHATSAPP_CONTACT}?text=${encodeURIComponent(message)}`;
}
