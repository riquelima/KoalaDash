import React from "react";

// Font Awesome Free only ships the US flag, so the three flags are drawn as
// tiny SVGs to keep the language picker visually consistent.
export function FlagIcon({
  code,
  className = "w-6 h-4",
}: {
  code: "en" | "pt" | "es";
  className?: string;
}) {
  if (code === "pt") {
    return (
      <svg viewBox="0 0 28 20" className={className} aria-hidden="true">
        <rect width="28" height="20" rx="2.5" fill="#009C3B" />
        <path d="M14 2.6 25.2 10 14 17.4 2.8 10 14 2.6Z" fill="#FFDF00" />
        <circle cx="14" cy="10" r="4.4" fill="#002776" />
        <path
          d="M9.8 8.5c2.6-.9 5.4-.7 8 .6"
          stroke="#fff"
          strokeWidth="0.9"
          fill="none"
        />
      </svg>
    );
  }

  if (code === "es") {
    return (
      <svg viewBox="0 0 28 20" className={className} aria-hidden="true">
        <rect width="28" height="20" rx="2.5" fill="#AA151B" />
        <rect y="5" width="28" height="10" fill="#F1BF00" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 28 20" className={className} aria-hidden="true">
      <rect width="28" height="20" rx="2.5" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={i * 1.54} width="28" height="1.54" fill="#B22234" />
      ))}
      <rect width="12" height="10.8" fill="#3C3B6E" />
      {[2, 5, 8, 10].map((x) =>
        [2, 5, 8].map((y) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="0.7" fill="#fff" />
        )),
      )}
    </svg>
  );
}
