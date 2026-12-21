import type { HTMLAttributes } from "react";

type AurevialLogoProps = HTMLAttributes<HTMLSpanElement> & {
  size?: number;
  showWordmark?: boolean;
};

export function AurevialLogo({
  size = 32,
  showWordmark = true,
  className = "",
  ...props
}: AurevialLogoProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-2.5 text-ink ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          className="fill-surface stroke-line-strong"
          strokeWidth="1.25"
        />
        <path
          d="M10 30L20 9L30 30M14.4 21H25.6"
          stroke="var(--logo-mark)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14.4 21H25.6L29.2 17.4"
          stroke="var(--logo-accent)"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="29.2" cy="17.4" r="1.8" fill="var(--logo-accent)" />
      </svg>
      {showWordmark && (
        <span className="text-base font-semibold tracking-[-0.02em]">
          Aurevial
        </span>
      )}
    </span>
  );
}
