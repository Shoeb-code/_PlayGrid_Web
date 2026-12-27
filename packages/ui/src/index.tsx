import React from 'react';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const DESIGN_TOKENS = {
  colors: {
    canvas: '#08090B',
    secondary: '#100F0D',
    surface: '#141210',
    surfaceSoft: '#100F0D',
    border: '#29221D',
    borderStrong: '#51230F',
    textPrimary: '#F5F2EF',
    textSecondary: '#A49B93',
    primary: '#6E3218',
    primaryHover: '#8B4525',
    primaryHighlight: '#A75A32',
    primaryDark: '#51230F',
    primaryDeep: '#321509',
  },
} as const;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'sunny' | 'mint';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#6E3218] hover:bg-[#8B4525] text-[#F5F2EF] border border-[#A75A32]/60 shadow-[0_3px_0_#321509,0_10px_22px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,242,239,0.22)]',
    secondary:
      'bg-[#100F0D] hover:bg-[#191512] text-[#F5F2EF] border border-[#29221D] hover:border-[#6E3218] shadow-[0_2px_0_#08090B,inset_0_1px_0_rgba(245,242,239,0.06)]',
    outline:
      'bg-[#141210]/70 hover:bg-[#321509]/55 text-[#F5F2EF] border border-[#6E3218] hover:border-[#A75A32]',
    ghost:
      'bg-transparent hover:bg-[#141210] text-[#A49B93] hover:text-[#F5F2EF] border border-transparent hover:border-[#29221D]',
    danger:
      'bg-[#51230F] hover:bg-[#6E3218] text-[#F5F2EF] shadow-[0_3px_0_#321509] border border-[#8B4525]/60',
    sunny:
      'bg-[#8B4525] hover:bg-[#A75A32] text-[#F5F2EF] shadow-[0_3px_0_#321509] border border-[#A75A32]/50 font-semibold',
    mint:
      'bg-[#321509] hover:bg-[#51230F] text-[#F5F2EF] shadow-[0_3px_0_#08090B] border border-[#6E3218] font-semibold',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'h-9 px-3.5 text-xs rounded-xl gap-1.5',
    md: 'h-11 px-5 text-sm rounded-xl gap-2',
    lg: 'h-12 px-7 text-base rounded-xl gap-2.5',
  };

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 active:translate-y-[1px] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#A75A32] focus:ring-offset-2 focus:ring-offset-[#08090B] disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'emerald' | 'amber' | 'rose' | 'sky';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[#100F0D] text-[#A49B93] border-[#29221D]',
    accent: 'bg-[#321509]/80 text-[#F5F2EF] border-[#6E3218]',
    emerald: 'bg-[#321509]/70 text-[#F5F2EF] border-[#8B4525]',
    amber: 'bg-[#51230F]/70 text-[#F5F2EF] border-[#A75A32]/60',
    rose: 'bg-[#1F1410] text-[#E6D5C9] border-[#51230F]',
    sky: 'bg-[#191512] text-[#F5F2EF] border-[#6E3218]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold tracking-wide rounded-lg border',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function SurfaceCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-[#141210] border border-[#29221D] shadow-[0_14px_36px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(245,242,239,0.04)] text-[#F5F2EF]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full h-11 px-4 rounded-xl bg-[#08090B] border border-[#29221D] text-sm text-[#F5F2EF] placeholder:text-[#A49B93]/70 focus:outline-none focus:bg-[#100F0D] focus:border-[#A75A32] focus:ring-2 focus:ring-[#6E3218]/40 transition-all',
        className
      )}
      {...props}
    />
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#08090B]/80 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-[#141210] border border-[#29221D] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden text-[#F5F2EF]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#29221D] bg-[#100F0D]">
          <h3 className="text-base font-bold text-[#F5F2EF]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#A49B93] hover:text-[#F5F2EF] text-sm font-medium px-3 py-1 rounded-lg border border-transparent hover:border-[#29221D] hover:bg-[#141210] cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
