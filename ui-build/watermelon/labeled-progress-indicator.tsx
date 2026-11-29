// Watermelon UI Labeled Progress Indicator, MIT, f79dc8fa1aa60088b32953ea3b402e05514664f5; controlled sample queue, no infinite shimmer.
'use client';

import { motion, AnimatePresence } from 'motion/react';

import { type FC } from 'react';

export interface LabeledProgressIndicatorProps {
  labels: string[];
  progress?: string;
  intervalMs?: number;
  showThemeToggle?: boolean;
  activeIndex?: number;
}

export const LabeledProgressIndicator: FC<LabeledProgressIndicatorProps> = ({
  labels,
  progress = '55%',
  intervalMs = 2000,
  activeIndex = 0,
}) => {
  // Advance only when the visitor changes the fictional queue; no autoplay.
  const labelIndex = Math.max(0,Math.min(labels.length-1,activeIndex));

  return (
    <div data-watermelon-component="labeled-progress-indicator" className="flex flex-col items-center gap-5" aria-live="polite">
      <div className="relative flex w-full items-center justify-center perspective-[800px] transform-3d">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={labelIndex}
            initial={{
              opacity: 0,
              y: 10,
              scale: 2,
              filter: 'blur(4px)',
              rotateX: -60,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              filter: 'blur(0px)',
              rotateX: 0,
            }}
            exit={{
              opacity: 0,
              filter: 'blur(4px)',
              rotateX: 90,
              scale: 0.9,
            }}
            transition={{
              type: 'spring',
              stiffness: 600,
              damping: 100,
              mass: 10,
            }}
            className="origin-bottom flex w-full items-center justify-center text-3xl font-bold text-foreground will-change-transform transform-3d"
          >
            {labels[labelIndex]}
          </motion.span>
        </AnimatePresence>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          initial={{ width: '0%' }}
          animate={{ width: progress }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className="relative h-full overflow-hidden rounded-full bg-primary"
        >

        </motion.div>
      </div>
    </div>
  );
};
