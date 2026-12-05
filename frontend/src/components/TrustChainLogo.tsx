import React from 'react';

export const TrustChainLogo: React.FC = () => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect width="28" height="28" rx="7" fill="#181A20" stroke="#EC7442" strokeOpacity="0.55" />
    <path
      d="M8.5 18.5L13.5 13.5L16.5 16.5L20.5 10"
      stroke="#EC7442"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="8.5" cy="18.5" r="2.2" fill="#181A20" stroke="#EC7442" strokeWidth="1.6" />
    <circle cx="13.5" cy="13.5" r="2" fill="#181A20" stroke="#F3F4F6" strokeWidth="1.6" />
    <circle cx="20.5" cy="10" r="2.2" fill="#EC7442" />
  </svg>
);
