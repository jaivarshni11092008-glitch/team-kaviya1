import React from 'react';

interface NexoraLogoProps {
  size?: number;
  className?: string;
}

export const NexoraLogo: React.FC<NexoraLogoProps> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NEXORA geometric emblem"
    >
      {/* Outer precision hexagonal frame */}
      <path
        d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
        stroke="#3478F6"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Interlocking operational bridge */}
      <path
        d="M10.5 23.5V12.5L25.5 23.5V12.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Telemetry network nodes */}
      <circle cx="10.5" cy="12.5" r="2.3" fill="#18B6C9" />
      <circle cx="25.5" cy="23.5" r="2.3" fill="#18B6C9" />
      <circle cx="18" cy="18" r="2.2" fill="#3478F6" />
    </svg>
  );
};
