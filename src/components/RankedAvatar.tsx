import { useId } from 'react';
import type { ListenRank } from '../types';

type AvatarSize = 'xs' | 'sm' | 'md' | 'card' | 'lg';

interface RankedAvatarProps {
  src?: string;
  alt: string;
  initial: string;
  rank?: ListenRank;
  size?: AvatarSize;
  /** Optional class override for unranked avatar styling (e.g. Navbar light mode grayscale) */
  unrankedClassName?: string;
  className?: string;
}

interface Palette {
  stops: [string, string, string, string, string];
  dark: string;
  light: string;
  ink: string;
  glow: string;
  bannerText: string;
  ordinalNum: string;
  ordinalSuffix: string;
}

const PALETTES: Record<ListenRank, Palette> = {
  1: {
    stops: ['#FFF1B8', '#F4C95D', '#C8921E', '#F8DB85', '#7F5200'],
    dark: '#6D4500',
    light: '#FFF6CE',
    ink: '#4A2E00',
    glow: 'rgba(244, 201, 93, 0.35)',
    bannerText: '1st PLACE',
    ordinalNum: '1',
    ordinalSuffix: 'st',
  },
  2: {
    stops: ['#FFFFFF', '#D8DEE6', '#8C96A5', '#E8EDF2', '#4B5563'],
    dark: '#3B4250',
    light: '#F8FAFC',
    ink: '#262C36',
    glow: 'rgba(216, 222, 230, 0.30)',
    bannerText: '2nd PLACE',
    ordinalNum: '2',
    ordinalSuffix: 'nd',
  },
  3: {
    stops: ['#FCE0C8', '#DF9B6D', '#A25A2C', '#EAC0A0', '#5E2D12'],
    dark: '#4D230C',
    light: '#FCEBDD',
    ink: '#3C1B08',
    glow: 'rgba(223, 155, 109, 0.30)',
    bannerText: '3rd PLACE',
    ordinalNum: '3',
    ordinalSuffix: 'rd',
  },
};

function starPath(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (-90 + i * 36) * (Math.PI / 180);
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

function sparklePath(cx: number, cy: number, r: number): string {
  const ir = r * 0.24;
  return `M${cx},${cy - r} Q${cx + ir},${cy - ir} ${cx + r},${cy} Q${cx + ir},${cy + ir} ${cx},${cy + r} Q${cx - ir},${cy + ir} ${cx - r},${cy} Q${cx - ir},${cy - ir} ${cx},${cy - r}Z`;
}

function rosettePath(cx: number, cy: number, outerR: number, innerR: number, lobes = 14): string {
  const pts: string[] = [];
  const total = lobes * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (-90 + (i * 360) / total) * (Math.PI / 180);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

// Generate symmetric laurel leaves hugging left & right arcs of center (100, 100)
const LAUREL_ANGLES = [22, 34, 46, 58, 70, 82, 94, 106, 118, 130, 142];

function LaurelLeaf({
  cx,
  cy,
  angleDeg,
  side,
  gradId,
  strokeColor,
}: {
  cx: number;
  cy: number;
  angleDeg: number;
  side: 1 | -1;
  gradId: string;
  strokeColor: string;
}) {
  // Base point on stem arc (radius ~76)
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const rStem = 77;
  const x = cx + side * Math.cos(rad) * rStem;
  const y = cy + Math.sin(rad) * rStem;
  const rot = side === 1 ? angleDeg - 18 : -angleDeg + 18;
  // Slightly larger leaves toward bottom-middle, tapering toward top tip
  const scale = angleDeg > 110 ? 0.92 : angleDeg < 35 ? 0.78 : 1.02;

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale})`}>
      {/* Outer leaf */}
      <path
        d="M0,0 C-5,-4 -7,-12 0,-19 C7,-12 5,-4 0,0 Z"
        transform={`translate(${side * 4}, -1) rotate(${side * 28})`}
        fill={`url(#${gradId})`}
        stroke={strokeColor}
        strokeWidth="0.65"
      />
      {/* Inner leaf */}
      <path
        d="M0,0 C-4,-4 -6,-10 0,-16 C6,-10 4,-4 0,0 Z"
        transform={`translate(${-side * 4}, 2) rotate(${-side * 34})`}
        fill={`url(#${gradId})`}
        stroke={strokeColor}
        strokeWidth="0.65"
      />
    </g>
  );
}

// Soundwave bars radiating neatly along an arc
const SOUNDWAVE_BAR_HEIGHTS = [3, 6, 9, 5, 11, 7, 4, 8, 12, 6, 9, 4, 7, 3];

function SoundwaveArc({
  cx,
  cy,
  radius,
  startDeg,
  endDeg,
  fill,
}: {
  cx: number;
  cy: number;
  radius: number;
  startDeg: number;
  endDeg: number;
  fill: string;
}) {
  const count = SOUNDWAVE_BAR_HEIGHTS.length;
  const step = (endDeg - startDeg) / (count - 1);
  return (
    <g opacity="0.92">
      {SOUNDWAVE_BAR_HEIGHTS.map((h, i) => {
        const deg = startDeg + i * step;
        const rad = ((deg - 90) * Math.PI) / 180;
        const x1 = cx + Math.cos(rad) * (radius - h / 2);
        const y1 = cy + Math.sin(rad) * (radius - h / 2);
        const x2 = cx + Math.cos(rad) * (radius + h / 2);
        const y2 = cy + Math.sin(rad) * (radius + h / 2);
        return (
          <line
            key={i}
            x1={x1.toFixed(1)}
            y1={y1.toFixed(1)}
            x2={x2.toFixed(1)}
            y2={y2.toFixed(1)}
            stroke={fill}
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

function MusicNoteIcon({
  x,
  y,
  scale = 1,
  fill,
  stroke,
  double = false,
}: {
  x: number;
  y: number;
  scale?: number;
  fill: string;
  stroke: string;
  double?: boolean;
}) {
  if (double) {
    return (
      <g transform={`translate(${x}, ${y}) scale(${scale})`}>
        <ellipse cx="-3.5" cy="4.2" rx="2.4" ry="1.8" transform="rotate(-18 -3.5 4.2)" fill={fill} stroke={stroke} strokeWidth="0.4" />
        <ellipse cx="3.2" cy="2.8" rx="2.4" ry="1.8" transform="rotate(-18 3.2 2.8)" fill={fill} stroke={stroke} strokeWidth="0.4" />
        <path d="M-1.5,3.8 L-1.5,-4.6 L5.2,-6.1 L5.2,2.4 M-1.5,-2.5 L5.2,-4" stroke={fill} strokeWidth="1.35" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <ellipse cx="-1" cy="4" rx="2.5" ry="1.85" transform="rotate(-18 -1 4)" fill={fill} stroke={stroke} strokeWidth="0.4" />
      <path d="M1,3.5 L1,-5.5 C2.5,-4.4 5,-3.6 4.8,-1.2" stroke={fill} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

const SIZE_CONFIG: Record<
  AvatarSize,
  {
    wrapperClass: string;
    innerClass: string;
    initialClass: string;
    detailed: boolean;
    showRibbon: boolean;
    showPip: boolean;
  }
> = {
  xs: {
    wrapperClass: 'w-7 h-7',
    innerClass: 'w-[18px] h-[18px]',
    initialClass: 'text-[10px]',
    detailed: false,
    showRibbon: false,
    showPip: false,
  },
  sm: {
    wrapperClass: 'w-11 h-11',
    innerClass: 'w-[28px] h-[28px]',
    initialClass: 'text-xs',
    detailed: false,
    showRibbon: false,
    showPip: true,
  },
  md: {
    wrapperClass: 'w-16 h-16',
    innerClass: 'w-[38px] h-[38px]',
    initialClass: 'text-sm',
    detailed: true,
    showRibbon: false,
    showPip: true,
  },
  card: {
    wrapperClass: 'w-[94px] h-[100px]',
    innerClass: 'w-[54px] h-[54px]',
    initialClass: 'text-xl',
    detailed: true,
    showRibbon: true,
    showPip: false,
  },
  lg: {
    wrapperClass: 'w-[156px] h-[168px] sm:w-[206px] sm:h-[222px]',
    innerClass: 'w-[90px] h-[90px] sm:w-[118px] sm:h-[118px]',
    initialClass: 'text-3xl sm:text-5xl',
    detailed: true,
    showRibbon: true,
    showPip: false,
  },
};

export function RankedAvatar({
  src,
  alt,
  initial,
  rank,
  size = 'md',
  unrankedClassName,
  className = '',
}: RankedAvatarProps) {
  const uid = useId().replace(/:/g, '');

  // Unranked: clean classic circular avatar
  if (!rank) {
    if (unrankedClassName) {
      return src ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className={`${unrankedClassName} rounded-full object-cover shrink-0 ${className}`}
        />
      ) : (
        <span
          className={`${unrankedClassName} rounded-full flex items-center justify-center font-serif italic shrink-0 ${className}`}
        >
          {initial}
        </span>
      );
    }

    if (size === 'lg') {
      return (
        <div
          className={`w-24 h-24 sm:w-36 sm:h-36 rounded-full border border-[#6F4B3B]/75 bg-[#1D1C1A] p-1 shadow-[0_14px_40px_rgba(0,0,0,0.5)] shrink-0 ${className}`}
        >
          {src ? (
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover contrast-[0.96] saturate-[0.93]"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#2A2E2B] flex items-center justify-center font-serif italic text-4xl sm:text-5xl text-[#D6A586]">
              {initial}
            </div>
          )}
        </div>
      );
    }

    const plainDim =
      size === 'xs'
        ? 'w-5 h-5 text-[11px]'
        : size === 'sm'
          ? 'w-8 h-8 text-xs'
          : size === 'card'
            ? 'w-14 h-14 text-xl'
            : 'w-10 h-10 text-base';

    return src ? (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`${plainDim} rounded-full object-cover border border-[#6F4B3B]/70 contrast-[0.96] saturate-[0.93] shrink-0 ${className}`}
      />
    ) : (
      <div
        className={`${plainDim} rounded-full bg-[#2A2E2B] border border-[#6F4B3B]/60 flex items-center justify-center font-serif italic text-[#D6A586] shrink-0 ${className}`}
      >
        {initial}
      </div>
    );
  }

  const palette = PALETTES[rank];
  const cfg = SIZE_CONFIG[size];
  const gradMain = `ra-main-${uid}`;
  const gradDiag = `ra-diag-${uid}`;
  const gradBanner = `ra-banner-${uid}`;
  const gradInner = `ra-inner-${uid}`;
  const viewBox = cfg.showRibbon ? '0 0 200 214' : '0 0 200 200';
  const avatarTopOffset = cfg.showRibbon ? 'top-[46.7%]' : 'top-1/2';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${cfg.wrapperClass} ${className}`}
      style={{ filter: `drop-shadow(0 6px 16px ${palette.glow})` }}
      aria-label={`${alt} — ${palette.bannerText.toLowerCase()} most listens`}
    >
      {/* Circular profile photo centered inside the ornate SVG frame */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden bg-[#1D1C1A] ${avatarTopOffset} ${cfg.innerClass}`}
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover contrast-[0.97] saturate-[0.95]"
          />
        ) : (
          <div
            className={`w-full h-full bg-[#2A2E2B] flex items-center justify-center font-serif italic text-[#D6A586] ${cfg.initialClass}`}
          >
            {initial}
          </div>
        )}
      </div>

      {/* Ornate metallic wreath, soundwave/stars/notes ring, rosette/medallion, crown & ribbon */}
      <svg
        viewBox={viewBox}
        className="w-full h-full pointer-events-none relative z-10 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradMain} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.stops[0]} />
            <stop offset="28%" stopColor={palette.stops[1]} />
            <stop offset="56%" stopColor={palette.stops[2]} />
            <stop offset="80%" stopColor={palette.stops[3]} />
            <stop offset="100%" stopColor={palette.stops[4]} />
          </linearGradient>
          <linearGradient id={gradDiag} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.stops[0]} />
            <stop offset="45%" stopColor={palette.stops[2]} />
            <stop offset="75%" stopColor={palette.stops[3]} />
            <stop offset="100%" stopColor={palette.stops[4]} />
          </linearGradient>
          <linearGradient id={gradInner} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.stops[1]} />
            <stop offset="50%" stopColor={palette.stops[2]} />
            <stop offset="100%" stopColor={palette.stops[4]} />
          </linearGradient>
          <linearGradient id={gradBanner} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.stops[0]} />
            <stop offset="45%" stopColor={palette.stops[1]} />
            <stop offset="100%" stopColor={palette.stops[2]} />
          </linearGradient>
        </defs>

        {/* Left & Right Laurel Wreath Stems */}
        <path
          d="M90,174 C36,158 14,102 36,42"
          fill="none"
          stroke={`url(#${gradMain})`}
          strokeWidth={cfg.detailed ? '3' : '4'}
          strokeLinecap="round"
        />
        <path
          d="M110,174 C164,158 186,102 164,42"
          fill="none"
          stroke={`url(#${gradDiag})`}
          strokeWidth={cfg.detailed ? '3' : '4'}
          strokeLinecap="round"
        />

        {/* Laurel leaves symmetrically wrapping both sides */}
        {LAUREL_ANGLES.map((angle) => (
          <g key={angle}>
            <LaurelLeaf
              cx={100}
              cy={100}
              angleDeg={angle}
              side={-1}
              gradId={gradMain}
              strokeColor={palette.dark}
            />
            <LaurelLeaf
              cx={100}
              cy={100}
              angleDeg={angle}
              side={1}
              gradId={gradDiag}
              strokeColor={palette.dark}
            />
          </g>
        ))}

        {/* Outer metallic bevel ring */}
        <circle
          cx="100"
          cy="100"
          r="67.5"
          fill="none"
          stroke={palette.dark}
          strokeWidth={cfg.detailed ? '12.5' : '11'}
        />
        <circle
          cx="100"
          cy="100"
          r="67.5"
          fill="none"
          stroke={`url(#${gradMain})`}
          strokeWidth={cfg.detailed ? '10.5' : '8.5'}
        />

        {/* Subtle inner groove rim framing the profile picture */}
        <circle
          cx="100"
          cy="100"
          r="61.5"
          fill="none"
          stroke={palette.dark}
          strokeWidth="1.2"
        />
        <circle
          cx="100"
          cy="100"
          r="60"
          fill="none"
          stroke={palette.light}
          strokeWidth="0.9"
          opacity="0.7"
        />
        <circle
          cx="100"
          cy="100"
          r="73.2"
          fill="none"
          stroke={palette.light}
          strokeWidth="0.75"
          opacity="0.65"
        />

        {/* Detailed motifs: soundwave bars, stars, musical notes */}
        {cfg.detailed && (
          <>
            {/* Top-left & top-right soundwave equalizer bars */}
            <SoundwaveArc
              cx={100}
              cy={100}
              radius={67.5}
              startDeg={-62}
              endDeg={-22}
              fill={palette.dark}
            />
            <SoundwaveArc
              cx={100}
              cy={100}
              radius={67.5}
              startDeg={22}
              endDeg={62}
              fill={palette.dark}
            />

            {/* Stars on the ring */}
            {rank === 1 ? (
              <>
                <path d={starPath(33.5, 98, 4.6, 2)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
                <path d={starPath(166.5, 98, 4.6, 2)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
              </>
            ) : (
              <>
                <path d={starPath(100, 32.5, 5.2, 2.2)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
                <path d={starPath(84, 34.4, 4, 1.7)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
                <path d={starPath(116, 34.4, 4, 1.7)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
                <path d={starPath(69.5, 39.8, 3.2, 1.4)} fill={palette.light} stroke={palette.dark} strokeWidth="0.5" />
                <path d={starPath(130.5, 39.8, 3.2, 1.4)} fill={palette.light} stroke={palette.dark} strokeWidth="0.5" />
                <path d={starPath(33.5, 98, 4, 1.8)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
                <path d={starPath(166.5, 98, 4, 1.8)} fill={palette.light} stroke={palette.dark} strokeWidth="0.6" />
              </>
            )}

            {/* Musical notes along bottom-left & bottom-right arcs */}
            <MusicNoteIcon x={44} y={136} scale={0.92} fill={palette.dark} stroke={palette.light} />
            <MusicNoteIcon x={57} y={150} scale={0.85} fill={palette.dark} stroke={palette.light} double />
            <MusicNoteIcon x={156} y={136} scale={0.92} fill={palette.dark} stroke={palette.light} double />
            <MusicNoteIcon x={142} y={150} scale={0.85} fill={palette.dark} stroke={palette.light} />
          </>
        )}

        {/* Gold 1st Place sparkles around outer edge */}
        {rank === 1 && cfg.detailed && (
          <g>
            <path d={sparklePath(22, 34, 6)} fill={palette.light} />
            <path d={sparklePath(179, 36, 5.5)} fill={palette.light} />
            <path d={sparklePath(174, 166, 6.2)} fill={palette.stops[0]} />
            <path d={sparklePath(28, 164, 4.5)} fill={palette.stops[0]} />
            <path d={sparklePath(14, 108, 3.8)} fill={palette.light} opacity="0.85" />
            <path d={sparklePath(187, 104, 3.8)} fill={palette.light} opacity="0.85" />
          </g>
        )}

        {/* 1st Place Top Rosette Medallion with ribbon tails */}
        {rank === 1 && cfg.detailed && (
          <g transform="translate(100, 26)">
            {/* Two notched ribbon tails underneath rosette */}
            <path
              d="M-12,14 L-19,35 L-11,31 L-4,35 L-2,14 Z"
              fill={`url(#${gradInner})`}
              stroke={palette.dark}
              strokeWidth="1"
            />
            <path
              d="M12,14 L19,35 L11,31 L4,35 L2,14 Z"
              fill={`url(#${gradInner})`}
              stroke={palette.dark}
              strokeWidth="1"
            />
            {/* Scalloped outer rosette */}
            <path
              d={rosettePath(0, 0, 23, 19.5, 12)}
              fill={`url(#${gradMain})`}
              stroke={palette.dark}
              strokeWidth="1.2"
            />
            <circle cx="0" cy="0" r="16.5" fill={`url(#${gradBanner})`} stroke={palette.dark} strokeWidth="0.9" />
            <circle cx="0" cy="0" r="14.2" fill="none" stroke={palette.light} strokeWidth="0.65" opacity="0.7" />
            {/* 1st text */}
            <text
              x="0"
              y="5.8"
              textAnchor="middle"
              fill={palette.ink}
              fontFamily="Georgia, serif"
              fontWeight="700"
              fontSize="16"
            >
              1<tspan fontSize="9.5" dy="-5">st</tspan>
            </text>
          </g>
        )}

        {/* 1st Place Crown resting inside the bottom rim */}
        {rank === 1 && cfg.detailed && (
          <g transform="translate(100, 152)">
            <path
              d="M-21,12 L-24,-6 L-11,2 L0,-13 L11,2 L24,-6 L21,12 Z"
              fill={`url(#${gradMain})`}
              stroke={palette.dark}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect
              x="-21"
              y="8"
              width="42"
              height="6"
              rx="1.5"
              fill={`url(#${gradInner})`}
              stroke={palette.dark}
              strokeWidth="1.1"
            />
            <circle cx="-24" cy="-7.2" r="2.2" fill={palette.light} stroke={palette.dark} strokeWidth="0.7" />
            <circle cx="0" cy="-14.4" r="2.6" fill={palette.light} stroke={palette.dark} strokeWidth="0.7" />
            <circle cx="24" cy="-7.2" r="2.2" fill={palette.light} stroke={palette.dark} strokeWidth="0.7" />
            <circle cx="-9" cy="11" r="1.4" fill={palette.light} />
            <circle cx="0" cy="11" r="1.7" fill={palette.light} />
            <circle cx="9" cy="11" r="1.4" fill={palette.light} />
          </g>
        )}

        {/* 2nd & 3rd Place bottom scalloped medallion */}
        {rank !== 1 && cfg.detailed && (
          <g transform="translate(100, 160)">
            <path
              d={rosettePath(0, 0, 21, 18.2, 12)}
              fill={`url(#${gradMain})`}
              stroke={palette.dark}
              strokeWidth="1.2"
            />
            <circle cx="0" cy="0" r="15.2" fill={`url(#${gradBanner})`} stroke={palette.dark} strokeWidth="0.9" />
            <circle cx="0" cy="0" r="13.2" fill="none" stroke={palette.light} strokeWidth="0.65" opacity="0.75" />
            <text
              x="0"
              y="5.5"
              textAnchor="middle"
              fill={palette.ink}
              fontFamily="Georgia, serif"
              fontWeight="700"
              fontSize="15"
            >
              {palette.ordinalNum}
              <tspan fontSize="9" dy="-4.5">{palette.ordinalSuffix}</tspan>
            </text>
          </g>
        )}

        {/* Bottom Ribbon Banner for card & lg sizes */}
        {cfg.showRibbon && (
          <g transform="translate(100, 182)">
            {/* Back left & right notched ribbon tails */}
            <path
              d="M-38,-2 L-64,-6 L-55,5 L-64,14 L-34,12 Z"
              fill={`url(#${gradInner})`}
              stroke={palette.dark}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M38,-2 L64,-6 L55,5 L64,14 L34,12 Z"
              fill={`url(#${gradInner})`}
              stroke={palette.dark}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Front curved ribbon plaque */}
            <path
              d="M-43,-9 L43,-9 C44,-9 45,-8 45,-7 L45,10 C45,11 44,12 43,12 L-43,12 C-44,12 -45,11 -45,10 L-45,-7 C-45,-8 -44,-9 -43,-9 Z"
              fill={`url(#${gradBanner})`}
              stroke={palette.dark}
              strokeWidth="1.25"
            />
            <path
              d="M-41.5,-6.5 L41.5,-6.5 L41.5,9.5 L-41.5,9.5 Z"
              fill="none"
              stroke={palette.light}
              strokeWidth="0.6"
              opacity="0.7"
            />
            <text
              x="0"
              y="1.5"
              textAnchor="middle"
              fill={palette.ink}
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              fontWeight="800"
              fontSize="10.2"
              letterSpacing="0.4"
            >
              {palette.bannerText}
            </text>
            <text
              x="0"
              y="8.4"
              textAnchor="middle"
              fill={palette.ink}
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              fontWeight="700"
              fontSize="5.4"
              letterSpacing="0.7"
            >
              MOST LISTENS
            </text>
          </g>
        )}

        {/* Compact rank pill at bottom for sm size (replies, follower modal) */}
        {cfg.showPip && !cfg.detailed && (
          <g transform="translate(100, 174)">
            <rect
              x="-28"
              y="-15"
              width="56"
              height="30"
              rx="15"
              fill={`url(#${gradBanner})`}
              stroke={palette.dark}
              strokeWidth="2.4"
            />
            <text
              x="0"
              y="7"
              textAnchor="middle"
              fill={palette.ink}
              fontFamily="Georgia, serif"
              fontWeight="800"
              fontSize="21"
            >
              {rank}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
