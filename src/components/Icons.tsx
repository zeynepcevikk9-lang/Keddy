type P = { size?: number; color?: string };
const base = (size: number, color: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.6,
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
export const LockIcon = ({ size = 14, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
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
export const PawIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><ellipse cx="12" cy="16" rx="4.5" ry="3.8" /><circle cx="6" cy="10.5" r="1.8" /><circle cx="9.5" cy="6.5" r="1.8" /><circle cx="14.5" cy="6.5" r="1.8" /><circle cx="18" cy="10.5" r="1.8" /></svg>
);
/** İnce belli çay bardağı ve tabağı (günlük seri). */
export const TeaIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)} strokeWidth={1.5}><path d="M8.5 4.5h7c0 2.6-1.8 3.6-1.8 6.2 0 2.2 1.8 3.2 1.8 6.3h-7c0-3.1 1.8-4.1 1.8-6.3 0-2.6-1.8-3.6-1.8-6.2z" /><path d="M9.6 12.5h4.8M5 19.5h14" /></svg>
);
/** Simit (ödüller). */
export const SimitIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)} strokeWidth={1.5}><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3" /><path d="M9 6.8l.4.6M14.6 6.8l-.4.6M17.2 10.2l-.7.2M17 14.4l-.7-.3M7 10.2l.7.2M7.2 14.4l.6-.3M10.4 17.4l.3-.7M13.8 17.4l-.3-.7" /></svg>
);
export const BellIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
);
export const SparkIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>
);
export const CompassIcon = ({ size = 24, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
);
export const RouteIcon = ({ size = 20, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16" /></svg>
);
export const ClockIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const FerryIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M3 17h18l-2 3H5z" /><path d="M6 17v-4h12v4M9 13V9h6v4M12 9V6" /><path d="M2 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1" opacity=".6" /></svg>
);
export const BulbIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></svg>
);
export const ChevronIcon = ({ size = 18, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="m9 6 6 6-6 6" /></svg>
);
export const HeartPlusIcon = ({ size = 20, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /><path d="M12 9.5v4M10 11.5h4" /></svg>
);
export const PictureIcon = ({ size = 22, color = 'currentColor' }: P) => (
  <svg {...base(size, color)}><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m5 17 5-4 3 2.5 3-3 4 4" /></svg>
);
