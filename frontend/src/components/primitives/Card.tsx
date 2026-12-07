import { motion, type HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/cn'

type Padding = 'none' | 'sm' | 'md' | 'lg'

export interface CardProps extends HTMLMotionProps<'div'> {
  padding?: Padding
  sunken?: boolean
}

const paddingClass: Record<Padding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8 max-sm:p-5',
}

export function Card({ padding = 'lg', sunken = false, className, children, ...rest }: CardProps) {
  return (
    <motion.div
      className={cn('panel', sunken && 'bg-bg-sunken', paddingClass[padding], className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
