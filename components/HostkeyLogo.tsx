import { useId, type CSSProperties } from 'react';
import { upper } from '@/lib/greek';

/**
 * Hostkey brand mark — a pitched-roof house whose doorway is a key.
 *
 * Built on a 32-unit grid with one stroke weight, rounded joins and no fills
 * except the small warm keyhole, so it sits comfortably next to lucide icons.
 */

interface HostkeyMarkProps {
  className?: string;
  /** Stroke weight in grid units (32-unit viewBox). */
  strokeWidth?: number;
  /** Colour of the keyhole accent. */
  accent?: string;
  title?: string;
}

/** Bare mark, drawn in `currentColor`. */
export function HostkeyMark({ className, strokeWidth = 2.1, accent = '#FCD34D', title }: HostkeyMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {/* roof with eaves */}
      <path d="M4.75 14.25 16 5.25l11.25 9" />
      {/* open walls — the key stands in as the doorway */}
      <path d="M8.25 12.25V26M23.75 12.25V26" />
      {/* key: bow + shaft + bit */}
      <circle cx="16" cy="15.25" r="3.25" />
      <path d="M16 18.5V26M16 21.75h2.75M16 24.5h1.75" />
      {/* warm keyhole accent */}
      <circle cx="16" cy="15.25" r="1.05" fill={accent} stroke="none" />
    </svg>
  );
}

const SIZES = {
  xs: { box: 'h-6 w-6 rounded-[7px]', mark: 'h-[19px] w-[19px]' },
  sm: { box: 'h-9 w-9 rounded-[11px]', mark: 'h-[29px] w-[29px]' },
  md: { box: 'h-10 w-10 rounded-xl', mark: 'h-8 w-8' },
  lg: { box: 'h-14 w-14 rounded-2xl', mark: 'h-11 w-11' },
} as const;

interface HostkeyBadgeProps {
  size?: keyof typeof SIZES;
  className?: string;
  style?: CSSProperties;
}

/** The mark on its green tile — the app icon / avatar form of the brand. */
export function HostkeyBadge({ size = 'md', className = '', style }: HostkeyBadgeProps) {
  const s = SIZES[size];
  const gid = useId().replace(/:/g, '');
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden text-white shadow-md shadow-emerald-800/20 ring-1 ring-inset ring-white/15 ${s.box} ${className}`}
      style={{ background: 'linear-gradient(150deg, #0FB99F 0%, #00A896 45%, #047857 100%)', ...style }}
    >
      {/* soft top light for subtle depth */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 10 10">
        <defs>
          <linearGradient id={`hk-sheen-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="10" height="10" fill={`url(#hk-sheen-${gid})`} />
      </svg>
      <HostkeyMark className={`relative ${s.mark} drop-shadow-[0_1px_0_rgba(4,47,46,0.25)]`} />
    </span>
  );
}

interface HostkeyLogoProps {
  size?: keyof typeof SIZES;
  /** Small line under the wordmark. */
  tagline?: string | null;
  className?: string;
  tone?: 'light' | 'dark';
}

/** Badge + wordmark lockup. */
export function HostkeyLogo({ size = 'md', tagline, className = '', tone = 'light' }: HostkeyLogoProps) {
  const word = tone === 'dark' ? 'text-white' : 'text-stone-900';
  const sub = tone === 'dark' ? 'text-white/55' : 'text-stone-500';
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <HostkeyBadge size={size} />
      <span className="flex flex-col leading-none">
        <span className={`text-xl font-extrabold tracking-tight ${word}`}>
          Host<span className={tone === 'dark' ? 'text-emerald-300' : 'text-emerald-600'}>key</span>
        </span>
        {tagline && (
          <span className={`mt-1 text-[10px] font-semibold uppercase tracking-wider ${sub}`}>{upper(tagline)}</span>
        )}
      </span>
    </span>
  );
}

export default HostkeyLogo;
