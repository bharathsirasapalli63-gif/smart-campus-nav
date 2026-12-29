import React, { useRef } from 'react';

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  index?: number;
  disabled?: boolean;
  interactive?: boolean;
  children: React.ReactNode;
}

export const TiltCard: React.FC<Props> = ({
  index = 0,
  disabled = false,
  interactive = true,
  className = '',
  style,
  children,
  onClick,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !interactive || !ref.current) return;
    if (window.matchMedia('(hover: none)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 8;
    const ry = (px - 0.5) * 8;
    ref.current.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-5px)`;
  };

  const handleLeave = () => {
    if (!ref.current) return;
    ref.current.style.transform = '';
  };

  return (
    <div
      ref={ref}
      className={`card ${interactive ? 'card-interactive' : ''} ${className}`}
      style={{ '--i': index, ...style } as React.CSSProperties}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      {...rest}
    >
      {children}
    </div>
  );
};
