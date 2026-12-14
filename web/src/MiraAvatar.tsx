import { useId } from 'react';

type MiraAvatarProps = {
  size: 'badge' | 'launcher' | 'chat' | 'message';
};

export default function MiraAvatar({ size }: MiraAvatarProps) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const scrubsGradient = `mira-scrubs-${gradientId}`;
  const hairGradient = `mira-hair-${gradientId}`;
  const lightGradient = `mira-light-${gradientId}`;

  return (
    <span className={`mira-avatar mira-avatar-${size}`} aria-hidden="true">
      <svg viewBox="0 0 96 96" fill="none" focusable="false">
        <defs>
          <linearGradient id={scrubsGradient} x1="25" y1="57" x2="72" y2="100" gradientUnits="userSpaceOnUse">
            <stop stopColor="#5E9A91" />
            <stop offset="1" stopColor="#286B66" />
          </linearGradient>
          <linearGradient id={hairGradient} x1="28" y1="11" x2="72" y2="63" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6A5147" />
            <stop offset="1" stopColor="#382E2B" />
          </linearGradient>
          <radialGradient id={lightGradient} cx="0" cy="0" r="1" gradientTransform="matrix(48 67 -67 48 25 14)" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F9F6EB" />
            <stop offset="1" stopColor="#D6E6DD" />
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="48" fill={`url(#${lightGradient})`} />
        <path d="M17 96c2-17 13-27 31-27s29 10 31 27H17Z" fill="#CBDCD2" />
        <path d="M25 96c2-13 8-21 17-25l6 8 7-8c10 4 15 12 17 25H25Z" fill={`url(#${scrubsGradient})`} />
        <path d="m41 71 7 9 7-9-3-7h-8l-3 7Z" fill="#D9A982" />
        <path d="M29 43c-4-10-2-23 5-30 6-7 18-10 28-5 12 5 17 17 14 31l-2 17c-2 8-9 13-21 13-14 0-22-8-23-18l-1-8Z" fill={`url(#${hairGradient})`} />
        <path d="M34 42c0-13 6-22 16-22s17 9 17 22v9c0 11-7 19-17 19S34 62 34 51v-9Z" fill="#D9A982" />
        <path d="M33 43c1-15 9-25 20-25 6 0 12 3 16 9-6-2-11-3-16-2-8 2-12 8-14 17l-2 5-4-4Z" fill={`url(#${hairGradient})`} />
        <path d="M35 44c-3-2-5 0-4 5 1 4 3 6 5 5l-1-10Zm29 0c3-2 5 0 4 5-1 4-3 6-5 5l1-10Z" fill="#D3A17F" />
        <path d="M42 47c1.6-1.3 3.4-1.3 5 0m4 0c1.6-1.3 3.4-1.3 5 0" stroke="#483934" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M45 51.5v2" stroke="#A9745E" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M43 58c3.2 2.7 7.8 2.7 11 0" stroke="#995F58" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M31 39c-2 7-1 16 2 22-7-4-10-11-9-21 1-8 4-15 9-20m32 1c8 7 11 17 9 28-1 5-3 9-7 12 3-10 1-21-3-29" fill={`url(#${hairGradient})`} />
        <path d="m42 78 6 8 7-8 5 3-5 15H39l-5-15 8-3Z" fill="#F4F1E8" />
        <path d="m42 78 6 8 7-8-3-2h-7l-3 2Z" fill="#E8E3D7" />
        <path d="M62 83v5" stroke="#D7B97E" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
