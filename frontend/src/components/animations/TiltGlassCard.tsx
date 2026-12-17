import { useState, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useThemeStore } from '@/store/themeStore';
import { cn } from '@/lib/utils';

export function TiltGlassCard({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const intensity = useThemeStore((s) => s.animationIntensity);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const allowTilt = intensity === 'full';

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!allowTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 4).toFixed(2)),
      ry: Number((px * 4).toFixed(2)),
    });
  };

  return (
    <motion.div
      initial={intensity === 'minimal' ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={
        allowTilt
          ? {
              transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }
          : undefined
      }
      className={cn(
        'glass-card glass-card-interactive p-5 transition-transform duration-200 will-change-transform',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

