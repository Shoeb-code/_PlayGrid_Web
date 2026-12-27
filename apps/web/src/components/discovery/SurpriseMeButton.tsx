'use client';

import { Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import React from 'react';

export function SurpriseMeButton({
  label = 'Surprise Me',
  disabled = false,
  onClick,
}: {
  label?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (disabled) return null;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={prefersReducedMotion ? undefined : { y: -2 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
      className="group inline-flex items-center gap-2 h-11 px-4 sm:px-5 rounded-xl bg-gradient-to-b from-[#8B4525] to-[#6E3218] hover:from-[#A75A32] hover:to-[#8B4525] border border-[#A75A32]/65 text-[#F5F2EF] text-sm font-extrabold shadow-[0_3px_0_#321509,0_8px_18px_-6px_rgba(110,50,24,0.55),inset_0_1px_0_rgba(245,242,239,0.2)] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090B]"
    >
      <Sparkles className="w-4 h-4 text-[#F5F2EF] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
      <span>{label}</span>
    </motion.button>
  );
}
