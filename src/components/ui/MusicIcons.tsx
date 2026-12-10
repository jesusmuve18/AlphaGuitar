import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const baseProps: IconProps = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

// ── Voices (1..4 stacked layer bars) ─────────────────────────────────────────

export function VoiceLayerIcon({
  count,
  className = 'w-4 h-4',
}: {
  count: 1 | 2 | 3 | 4;
  className?: string;
}) {
  return (
    <svg {...baseProps} className={className}>
      {Array.from({ length: count }, (_, i) => {
        const cx = count === 1 ? 10 : 4 + (i * 12) / (count - 1);
        return (
          <circle
            key={i}
            cx={cx}
            cy={10}
            r={count <= 2 ? 2.6 : 1.9}
            fill="currentColor"
            stroke="none"
          />
        );
      })}
    </svg>
  );
}

export function ChordGridIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="4" y="4" width="12" height="12" rx="1" strokeWidth="1.4" />
      <line x1="4" y1="6" x2="16" y2="6" strokeWidth="2.2" />
      <line x1="8" y1="6" x2="8" y2="16" strokeWidth="1.1" />
      <line x1="12" y1="6" x2="12" y2="16" strokeWidth="1.1" />
      <line x1="4" y1="10" x2="16" y2="10" strokeWidth="1.1" />
      <line x1="4" y1="13" x2="16" y2="13" strokeWidth="1.1" />
      <circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="11.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

// ── Measure / Bar Controls ───────────────────────────────────────────────────

export function TimeSigIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="3" y1="6" x2="17" y2="6" strokeWidth="1" opacity="0.45" />
      <line x1="3" y1="10" x2="17" y2="10" strokeWidth="1" opacity="0.45" />
      <line x1="3" y1="14" x2="17" y2="14" strokeWidth="1" opacity="0.45" />
      <path d="M8.5 4.5v5M7 7h5M11 4.5v5" strokeWidth="1.5" />
      <path d="M8.5 11v5M7 13.5h5M11 11v5" strokeWidth="1.5" />
    </svg>
  );
}

export function RepeatStartIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="5" y1="4" x2="5" y2="16" strokeWidth="2.6" />
      <line x1="8.5" y1="4" x2="8.5" y2="16" strokeWidth="1.2" />
      <circle cx="12.5" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function RepeatEndIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="7.5" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="7.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <line x1="11.5" y1="4" x2="11.5" y2="16" strokeWidth="1.2" />
      <line x1="15" y1="4" x2="15" y2="16" strokeWidth="2.6" />
    </svg>
  );
}

export function InsertBeatIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="6.5" cy="13.5" rx="2.7" ry="2" transform="rotate(-18 6.5 13.5)" fill="currentColor" stroke="none" />
      <line x1="9" y1="13" x2="9" y2="5" strokeWidth="1.5" />
      <line x1="14.5" y1="7" x2="14.5" y2="13" strokeWidth="1.6" />
      <line x1="11.5" y1="10" x2="17.5" y2="10" strokeWidth="1.6" />
    </svg>
  );
}

export function InsertBarIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="4" y1="4" x2="4" y2="16" strokeWidth="1.6" />
      <line x1="16" y1="4" x2="16" y2="16" strokeWidth="1.6" />
      <line x1="10" y1="7" x2="10" y2="13" strokeWidth="1.6" />
      <line x1="7" y1="10" x2="13" y2="10" strokeWidth="1.6" />
    </svg>
  );
}

export function DeleteBarIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="4" y1="4" x2="4" y2="16" strokeWidth="1.6" />
      <line x1="16" y1="4" x2="16" y2="16" strokeWidth="1.6" />
      <line x1="7.5" y1="7.5" x2="12.5" y2="12.5" strokeWidth="1.6" />
      <line x1="12.5" y1="7.5" x2="7.5" y2="12.5" strokeWidth="1.6" />
    </svg>
  );
}

// ── Note Durations (Whole -> 32nd) ───────────────────────────────────────────

export function WholeNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="10" cy="11" rx="4.4" ry="3.1" strokeWidth="1.8" />
    </svg>
  );
}

export function HalfNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="8.2" cy="14" rx="3.4" ry="2.4" transform="rotate(-22 8.2 14)" strokeWidth="1.7" />
      <line x1="11.2" y1="13.2" x2="11.2" y2="3.8" strokeWidth="1.6" />
    </svg>
  );
}

export function QuarterNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="8.2" cy="14" rx="3.4" ry="2.4" transform="rotate(-22 8.2 14)" fill="currentColor" stroke="none" />
      <line x1="11" y1="13.4" x2="11" y2="3.8" strokeWidth="1.6" />
    </svg>
  );
}

export function EighthNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="7.4" cy="14.2" rx="3.2" ry="2.3" transform="rotate(-22 7.4 14.2)" fill="currentColor" stroke="none" />
      <line x1="10.1" y1="13.6" x2="10.1" y2="3.8" strokeWidth="1.6" />
      <path d="M10.1 4.2c2.8 1.1 4.4 2.8 3.8 5.6" strokeWidth="1.7" />
    </svg>
  );
}

export function SixteenthNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="7.2" cy="14.4" rx="3.1" ry="2.2" transform="rotate(-22 7.2 14.4)" fill="currentColor" stroke="none" />
      <line x1="9.9" y1="13.8" x2="9.9" y2="3.5" strokeWidth="1.6" />
      <path d="M9.9 3.8c2.8 1 4.3 2.5 3.8 4.8" strokeWidth="1.6" />
      <path d="M9.9 7.2c2.8 1 4.3 2.5 3.8 4.8" strokeWidth="1.6" />
    </svg>
  );
}

export function ThirtySecondNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="7" cy="14.8" rx="3" ry="2.1" transform="rotate(-22 7 14.8)" fill="currentColor" stroke="none" />
      <line x1="9.6" y1="14.2" x2="9.6" y2="3" strokeWidth="1.5" />
      <path d="M9.6 3.3c2.8 0.9 4.2 2.1 3.8 4" strokeWidth="1.5" />
      <path d="M9.6 6.2c2.8 0.9 4.2 2.1 3.8 4" strokeWidth="1.5" />
      <path d="M9.6 9.1c2.8 0.9 4.2 2.1 3.8 4" strokeWidth="1.5" />
    </svg>
  );
}

export function DotModifierIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <ellipse cx="7.5" cy="13.5" rx="3" ry="2.1" transform="rotate(-20 7.5 13.5)" fill="currentColor" stroke="none" />
      <line x1="10" y1="13" x2="10" y2="4.5" strokeWidth="1.5" />
      <circle cx="14.2" cy="13.5" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TripletIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M4 6.5V4.8h12v1.7" strokeWidth="1.3" />
      <circle cx="5.2" cy="14.2" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="10" cy="14.2" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="14.2" r="1.8" fill="currentColor" stroke="none" />
      <line x1="6.7" y1="14" x2="6.7" y2="8.5" strokeWidth="1.3" />
      <line x1="11.5" y1="14" x2="11.5" y2="8.5" strokeWidth="1.3" />
      <line x1="16.3" y1="14" x2="16.3" y2="8.5" strokeWidth="1.3" />
      <line x1="6.7" y1="8.5" x2="16.3" y2="8.5" strokeWidth="1.8" />
    </svg>
  );
}

export function QuarterRestIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M8.5 3.5l3.2 3.4-3 3.1 3.2 3.2c-1.8-.3-3.2.5-3.2 1.9 0 1 .7 1.7 1.8 2"
        strokeWidth="1.7"
      />
    </svg>
  );
}

// ── Dynamics (8 progressive intensity bar levels: ppp -> fff) ────────────────

export function DynamicLevelIcon({
  level,
  className = 'w-4 h-4',
}: {
  level: number; // 1..8
  className?: string;
}) {
  const barCount = 4;
  const activeBars = Math.ceil(level / 2);
  const halfLast = level % 2 === 1;
  return (
    <svg {...baseProps} className={className}>
      {Array.from({ length: barCount }, (_, i) => {
        const h = 4 + i * 3;
        const x = 3.5 + i * 3.8;
        const y = 16 - h;
        const isFilled = i + 1 < activeBars || (i + 1 === activeBars && !halfLast);
        const isHalf = i + 1 === activeBars && halfLast;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width="2.4"
            height={h}
            rx="0.7"
            fill={isFilled ? 'currentColor' : isHalf ? 'currentColor' : 'none'}
            fillOpacity={isFilled ? 1 : isHalf ? 0.5 : 0}
            stroke="currentColor"
            strokeWidth={isFilled || isHalf ? 0 : 1.1}
            opacity={isFilled || isHalf ? 1 : 0.35}
          />
        );
      })}
    </svg>
  );
}

// ── Guitar Techniques (pure graphical musical symbols) ───────────────────────

export function HammerPullIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M5 9.5C7 5 13 5 15 9.5" strokeWidth="1.7" />
      <circle cx="5.2" cy="13.5" r="2.1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="13.5" r="2.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function BendIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="5.5" cy="14.5" r="2" fill="currentColor" stroke="none" />
      <path d="M7.5 14.5C11.5 14.5 13 11 13 5" strokeWidth="1.7" />
      <polyline points="10.2 7.5 13 4.5 15.8 7.5" strokeWidth="1.7" />
    </svg>
  );
}

export function SlideIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="5" cy="14" r="2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="2" fill="currentColor" stroke="none" />
      <line x1="7.3" y1="12.2" x2="12.7" y2="7.8" strokeWidth="1.7" />
    </svg>
  );
}

export function PalmMuteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="3" y1="13.5" x2="17" y2="13.5" strokeWidth="1.3" opacity="0.5" />
      <path d="M5 12c0-3.2 2.2-5.5 5-5.5s5 2.3 5 5.5" strokeWidth="1.7" />
      <line x1="6" y1="16" x2="14" y2="16" strokeWidth="1.5" strokeDasharray="2 2" />
    </svg>
  );
}

export function VibratoIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path
        d="M2.5 10.5l2.5-3 2.5 5 2.5-5 2.5 5 2.5-5 2.5 3"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function LetRingIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="6" cy="10" r="2.2" fill="currentColor" stroke="none" />
      <path d="M10.5 7.2a4.2 4.2 0 0 1 0 5.6" strokeWidth="1.6" />
      <path d="M13.5 5a7.2 7.2 0 0 1 0 10" strokeWidth="1.5" />
    </svg>
  );
}

export function NaturalHarmonicIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <polygon points="10,4.5 15.5,10 10,15.5 4.5,10" strokeWidth="1.7" />
    </svg>
  );
}

export function ArtificialHarmonicIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <polygon
        points="10,4.5 15.5,10 10,15.5 4.5,10"
        fill="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function DeadNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="5.5" y1="5.5" x2="14.5" y2="14.5" strokeWidth="2.1" />
      <line x1="14.5" y1="5.5" x2="5.5" y2="14.5" strokeWidth="2.1" />
    </svg>
  );
}

export function GhostNoteIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M6.2 5.2C4.2 7.5 4.2 12.5 6.2 14.8" strokeWidth="1.6" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" stroke="none" />
      <path d="M13.8 5.2C15.8 7.5 15.8 12.5 13.8 14.8" strokeWidth="1.6" />
    </svg>
  );
}

export function AccentIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <polyline points="5 6.5 15 10 5 13.5" strokeWidth="1.9" />
    </svg>
  );
}

export function TapIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <line x1="10" y1="3.5" x2="10" y2="10.5" strokeWidth="1.7" />
      <polyline points="7.2 8 10 10.8 12.8 8" strokeWidth="1.7" />
      <circle cx="10" cy="14.8" r="2.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PickDownIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M5.5 14.5V6h9v8.5" strokeWidth="1.7" />
      <line x1="5.5" y1="6.8" x2="14.5" y2="6.8" strokeWidth="2.8" />
    </svg>
  );
}

export function PickUpIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <polyline points="5.5 5.5 10 15 14.5 5.5" strokeWidth="1.9" />
    </svg>
  );
}

