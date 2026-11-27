interface LogoProps {
  size?: number;
  className?: string;
}

/** Brand mark: a plate, a saffron dashed rim, and a check for "cleared to order". */
export function Logo({ size = 34, className }: LogoProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="AllerTable"
    >
      <rect width="512" height="512" rx="116" fill="#123a2b" />
      <circle cx="256" cy="268" r="140" fill="none" stroke="#fbf7ed" strokeWidth="18" />
      <circle
        cx="256"
        cy="268"
        r="98"
        fill="none"
        stroke="#e9a23b"
        strokeWidth="10"
        strokeDasharray="10 16"
        strokeLinecap="round"
      />
      <path
        d="M198 300l40 40 82-104"
        fill="none"
        stroke="#fbf7ed"
        strokeWidth="30"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="256" cy="120" r="14" fill="#e9a23b" />
    </svg>
  );
}
