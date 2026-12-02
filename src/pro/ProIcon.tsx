import React from 'react';

interface ProIconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

export const ProIcon: React.FC<ProIconProps> = ({name, className = '', filled = false}) => (
  <span
    aria-hidden="true"
    className={`material-symbols-outlined select-none leading-none ${className}`}
    style={filled ? {fontVariationSettings: "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24"} : undefined}
  >
    {name}
  </span>
);
