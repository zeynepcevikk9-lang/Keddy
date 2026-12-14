type P = { size?: number; color?: string };
const base = (size: number, color: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});
export const PinIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
);
export const CardsIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 9h6" /></svg>
);
export const HelpIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11z" /><path d="M12 9v5M9.5 11.5h5" /></svg>
);
export const UserIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>
);
export const CameraIcon = ({ size = 20, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
export const BackIcon = ({ size = 22, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M15 5l-7 7 7 7" /></svg>
);
export function CatEyesLogo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="21" fill="#E5EDF3" />
      <path d="M11 22 Q15.5 15 20 22 Q15.5 27 11 22Z M24 22 Q28.5 15 33 22 Q28.5 27 24 22Z" fill="#17263A" />
      <rect x="14.8" y="18.5" width="1.6" height="7" rx=".8" fill="#E5EDF3" />
      <rect x="27.8" y="18.5" width="1.6" height="7" rx=".8" fill="#E5EDF3" />
    </svg>
  );
}
export const PawIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><ellipse cx="12" cy="16" rx="4.5" ry="3.8" /><circle cx="6" cy="10.5" r="1.8" /><circle cx="9.5" cy="6.5" r="1.8" /><circle cx="14.5" cy="6.5" r="1.8" /><circle cx="18" cy="10.5" r="1.8" /></svg>
);
/** İnce belli çay bardağı ve tabağı (günlük seri). */
export const TeaIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)} strokeWidth={1.7}><path d="M8.5 4.5h7c0 2.6-1.8 3.6-1.8 6.2 0 2.2 1.8 3.2 1.8 6.3h-7c0-3.1 1.8-4.1 1.8-6.3 0-2.6-1.8-3.6-1.8-6.2z" /><path d="M9.6 12.5h4.8M5 19.5h14" /></svg>
);
/** Simit (ödüller). */
export const SimitIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)} strokeWidth={1.7}><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3" /><path d="M9 6.8l.4.6M14.6 6.8l-.4.6M17.2 10.2l-.7.2M17 14.4l-.7-.3M7 10.2l.7.2M7.2 14.4l.6-.3M10.4 17.4l.3-.7M13.8 17.4l-.3-.7" /></svg>
);
export const BellIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
);
export const SparkIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>
);
