// Watermelon UI Show QR, MIT, f79dc8fa1aa60088b32953ea3b402e05514664f5; real public demo URL and accessible controls.
'use client';

import { X, Link } from 'lucide-react';
import { IoQrCodeOutline } from 'react-icons/io5';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  type Transition,
} from 'motion/react';
import { useEffect, useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import useMeasure from 'react-use-measure';

interface ShowQrProps {
  value: string;
  buttonLabel?: string;
  onCopy?: () => void;
}

export const ShowQr = ({
  value,
  buttonLabel = 'Show QR Code',
  onCopy,
}: ShowQrProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [copyError,setCopyError]=useState(false);
  const triggerRef=useRef<HTMLButtonElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(isExpanded)closeRef.current?.focus({preventScroll:true});},[isExpanded]);

  const [ref, bounds] = useMeasure();

  useEffect(() => {
    if (isCopied) {
      const t = setTimeout(() => setIsCopied(false), 2000);
      return () => clearTimeout(t);
    }
  }, [isCopied]);

  const springConfig: Transition = {
    type: 'spring',
    bounce: 0.25,
    visualDuration: 0.35,
  };

  const collapsedTransition: Transition = {
    type: 'spring',
    bounce: 0.15,
    visualDuration: 0.35,
  };

  return (
    <div data-watermelon-component="show-qr" className="flex w-full items-center justify-center overflow-hidden" onKeyDown={e=>{if(e.key==="Escape"&&isExpanded){setIsExpanded(false);setIsCopied(false);setCopyError(false);requestAnimationFrame(()=>triggerRef.current?.focus({preventScroll:true}));}}}>
      <MotionConfig
        transition={isExpanded ? springConfig : collapsedTransition}
      >
        <motion.div
          initial={{
            width: 190,
          }}
          animate={{
            width: isExpanded ? 250 : 190,
            height: isExpanded ? bounds.height : 48,
          }}
          className="overflow-hidden rounded-[24px] bg-muted border border-border"
        >
          <div ref={ref} className="relative">
            <AnimatePresence mode="popLayout" initial={false}>
              {!isExpanded ? (
                <motion.button
                  type="button" ref={triggerRef} aria-expanded={false}
                  key="collapsed"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 px-4 py-3 font-medium text-foreground"
                  onClick={() => setIsExpanded(true)}
                  initial={{ opacity: 0, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, filter: 'blur(4px)' }}
                >
                  <IoQrCodeOutline className="size-6" />
                  <span>{buttonLabel}</span>
                </motion.button>
              ) : (
                <motion.div
                  key="expanded"
                  className="flex flex-col items-center gap-2 p-4 text-neutral-900 dark:text-white"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{
                    opacity: 0,
                    transition: {
                      duration: 0.2,
                      ease: 'easeOut',
                    },
                  }}
                >
                  <motion.div
                    className="flex h-[220px] w-[220px] items-center justify-center rounded-2xl border border-gray-200 bg-white p-4"
                    initial={{ opacity: 0, y: 60, scale: 1.2 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                  >
                    <QRCodeSVG
                      value={value}
                      size={200}
                      level="H"
                      fgColor="#102344"
                      bgColor="transparent"
                      className="h-full w-full" marginSize={4}
                    />
                  </motion.div>

                  <div className="flex w-full items-center gap-2">
                    <motion.button type="button" aria-label={isCopied?"Copied demo link":"Copy demo link"}
                      className="flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full border border-gray-200 bg-white p-2 text-sm font-medium dark:border-white/10 dark:bg-neutral-950"
                      onClick={async () => {
                        try { await navigator.clipboard.writeText(value); setIsCopied(true);setCopyError(false);onCopy?.(); } catch {setCopyError(true);}
                      }}
                      layout
                    >
                      <motion.div layout>
                        <Link />
                      </motion.div>
                      <AnimatedText
                        from="Copy"
                        to="Copied"
                        isCopied={isCopied}
                      />
                      <motion.span layout>Link</motion.span>
                    </motion.button>

                    <button type="button" ref={closeRef} aria-label="Close demo QR"
                      className="flex cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white p-2 dark:border-white/10 dark:bg-neutral-950"
                      onClick={() => {
                        setIsExpanded(false);
                        setIsCopied(false);setCopyError(false);requestAnimationFrame(()=>triggerRef.current?.focus({preventScroll:true}));
                      }}
                    >
                      <X />
                    </button>
                  </div>
                  {copyError && <a href={value} className="text-sm text-primary">Open demo link</a>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </MotionConfig>
    </div>
  );
};

const AnimatedText = ({
  from,
  to,
  isCopied,
}: {
  from: string;
  to: string;
  isCopied: boolean;
}) => {
  const activeText = isCopied ? to : from;

  return (
    <div className="relative flex text-sm tracking-tight will-change-transform">
      <AnimatePresence mode="popLayout" initial={false}>
        {activeText.split('').map((char, index) => {
          const displayChar = char === ' ' ? '\u00A0' : char;

          return (
            <motion.span
              key={char + index}
              layout
              initial={{ opacity: 0, y: 5, scale: 0.7 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: {
                  type: 'spring',
                  stiffness: 200,
                  damping: 20,
                  delay: 0.03 * index,
                },
              }}
              exit={{ opacity: 0, y: -5, scale: 0.7 }}
            >
              {displayChar}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
