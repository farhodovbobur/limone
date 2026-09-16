import { useId } from 'react';

export function ColorDot({
  hex,
  hex2,
  size = 16,
}: {
  hex: string | null;
  hex2?: string | null;
  size?: number;
}) {
  const clip = useId();
  const base = hex ?? 'transparent';
  const ring = 'rgba(0,0,0,.14)';

  return (
    <svg
      aria-hidden
      className="flex-none"
      width={size}
      height={size}
      viewBox="0 0 20 20"
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="10" cy="10" r="10" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="20" height="20" fill={base} />
        {hex2 != null && hex != null && (
          <path d="M20 0 L20 20 L0 20 Z" fill={hex2} />
        )}
      </g>
      <circle cx="10" cy="10" r="9.5" fill="none" stroke={ring} />
    </svg>
  );
}
