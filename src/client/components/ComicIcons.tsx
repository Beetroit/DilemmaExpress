interface IconProps {
  className?: string;
}

export function TrackIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M5 2L3 14M11 2L13 14M3.5 5H12.5M3 9H13M2.5 13H13.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
    </svg>
  );
}

export function FuelIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M4 3H10L12 5V14H4V3Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 1.8H8.5M6 7.5L9.5 11M9.5 7.5L6 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HullIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M8 1.5L13.5 3.8V8.2C13.5 11.4 11 13.7 8 14.8C5 13.7 2.5 11.4 2.5 8.2V3.8L8 1.5Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 4.2V12" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

export function HeartIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M8 13.8C8 13.8 2 10 2 5.6C2 3.7 3.5 2.2 5.3 2.2C6.5 2.2 7.4 2.9 8 3.9C8.6 2.9 9.5 2.2 10.7 2.2C12.5 2.2 14 3.7 14 5.6C14 10 8 13.8 8 13.8Z" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function SeatPersonIcon({ count = 1, className = 'h-3.5 w-3.5' }: { count?: 1 | 2; className?: string }) {
  if (count === 2) {
    return (
      <svg viewBox="0 0 18 16" fill="none" className={className} aria-hidden="true">
        <circle cx="6" cy="5" r="2.2" fill="currentColor" />
        <path d="M2.2 13.5C2.2 10.8 3.8 9.2 6 9.2C8.2 9.2 9.8 10.8 9.8 13.5" fill="currentColor" />
        <circle cx="12.2" cy="5.8" r="1.9" fill="currentColor" />
        <path d="M9.4 13.5C9.4 11.2 10.7 9.8 12.4 9.8C14.1 9.8 15.5 11.2 15.5 13.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="5" r="2.5" fill="currentColor" />
      <path d="M3.5 14C3.5 10.8 5.4 9 8 9C10.6 9 12.5 10.8 12.5 14" fill="currentColor" />
    </svg>
  );
}

export function SpeakerIcon({ muted, className = 'h-3.5 w-3.5' }: { muted: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M2.5 6H5.5L9.5 2.8V13.2L5.5 10H2.5V6Z" fill="currentColor" />
      {muted ? (
        <path d="M11.5 5.5L14.5 10.5M14.5 5.5L11.5 10.5" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <>
          <path d="M11.6 5.6C12.4 6.4 12.8 7.2 12.8 8C12.8 8.8 12.4 9.6 11.6 10.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M13.4 3.9C14.6 5 15.2 6.4 15.2 8C15.2 9.6 14.6 11 13.4 12.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function ScanBoltIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M9.2 1.5L3.5 8.8H7.8L6.8 14.5L12.5 7.2H8.2L9.2 1.5Z" fill="currentColor" stroke="#0b0b10" strokeWidth="1" />
    </svg>
  );
}

export function BioPulseIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
      <path d="M2.8 8H5.3L6.6 5.2L8.4 10.8L9.8 7.2L10.8 8H13.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BagIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M5.5 5V3.4C5.5 2.7 6.1 2.2 6.8 2.2H9.2C9.9 2.2 10.5 2.7 10.5 3.4V5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2.5" y="5" width="11" height="8.5" rx="1" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M2.5 8.5H13.5M7 8.5V10.2H9V8.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function ThrottleIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M2 11.5L7.5 4.5M10 3L14 7L10 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 7H13.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function DoorBoardIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="2" width="10" height="12" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.18" />
      <path d="M8 2V14M5.5 8H6.5M9.5 8H10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ClueEyeIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M1.5 8C3.3 4.8 5.5 3.4 8 3.4C10.5 3.4 12.7 4.8 14.5 8C12.7 11.2 10.5 12.6 8 12.6C5.5 12.6 3.3 11.2 1.5 8Z" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8" cy="8" r="2" fill="currentColor" />
    </svg>
  );
}

export function ConsequenceVignette({ tone }: { tone: 'good' | 'warn' | 'danger' | 'cure' }) {
  if (tone === 'danger') {
    return (
      <svg viewBox="0 0 64 48" className="animate-float-svg h-11 w-14 shrink-0" aria-hidden="true">
        <polygon points="8,4 22,12 34,2 44,14 58,8 50,24 62,36 44,38 36,46 24,36 10,44 14,28 2,20 14,14" fill="#e11d48" stroke="#0b0b10" strokeWidth="2.5" />
        <circle cx="32" cy="24" r="10" fill="#fef08a" stroke="#0b0b10" strokeWidth="2.5" />
        <path d="M27 20L37 28M37 20L27 28" stroke="#0b0b10" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'cure') {
    return (
      <svg viewBox="0 0 64 48" className="animate-float-svg h-11 w-14 shrink-0" aria-hidden="true">
        <rect x="24" y="6" width="16" height="36" rx="4" fill="#38bdf8" stroke="#0b0b10" strokeWidth="3" />
        <rect x="26" y="3" width="12" height="5" fill="#0b0b10" />
        <rect x="27" y="18" width="10" height="19" fill="#0ea5e9" />
        <path d="M32 13V23M27 18H37" stroke="#f8fafc" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M12 16L18 19M46 19L52 16M11 30L18 28M46 28L53 30" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (tone === 'warn') {
    return (
      <svg viewBox="0 0 64 48" className="animate-float-svg h-11 w-14 shrink-0" aria-hidden="true">
        <path d="M6 16H36L46 10L58 24L46 38L36 32H6Z" fill="#f59e0b" stroke="#0b0b10" strokeWidth="2.8" />
        <path d="M12 20H32M10 28H28" stroke="#0b0b10" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="45" cy="24" r="5" fill="#fef3c7" stroke="#0b0b10" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 48" className="animate-float-svg h-11 w-14 shrink-0" aria-hidden="true">
      <rect x="12" y="6" width="40" height="36" fill="#10b981" stroke="#0b0b10" strokeWidth="3" />
      <path d="M32 6V42" stroke="#0b0b10" strokeWidth="2.4" />
      <path d="M21 25L29 33L44 16" fill="none" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
