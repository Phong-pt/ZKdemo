import { motion, type HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'success' | 'danger'
type Size = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'ref'> {
  variant?: Variant
  size?: Size
  pill?: boolean
}

const variantClass: Record<Variant, string> = {
  primary: 'bg-ink text-white hover:bg-ink-2',
  secondary: 'bg-white text-ink border border-line hover:border-ink',
  ghost: 'bg-transparent text-ink-3 hover:text-ink underline-offset-4 hover:underline',
  success: 'bg-green-bg text-green',
  danger: 'bg-white text-seal border border-seal/40 hover:border-seal',
}

const sizeClass: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-[13px]',
  md: 'px-5 py-3 text-[15px]',
  lg: 'px-6 py-3.5 text-[15px]',
}

export function Button({
  variant = 'primary',
  size = 'md',
  pill = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 ease-out',
        variantClass[variant],
        sizeClass[size],
        pill ? 'rounded-full' : 'rounded-[var(--radius-ctl)]',
        disabled && 'opacity-45 cursor-not-allowed pointer-events-none',
        className,
      )}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
