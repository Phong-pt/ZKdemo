import { cn } from '@/lib/cn'

export function StepList({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {steps.map((label, i) => {
        const index = i + 1
        const state = current > index ? 'done' : current === index ? 'active' : 'todo'
        return (
          <li key={label} className="flex gap-3 items-start relative pb-4 last:pb-0">
            {i < steps.length - 1 && (
              <span
                className={cn('absolute left-[11px] top-6 bottom-0 w-px', state === 'done' ? 'bg-green' : 'bg-line')}
                aria-hidden
              />
            )}
            <span
              className={cn(
                'relative z-[1] w-[23px] h-[23px] flex-none rounded-full flex items-center justify-center text-[12px] font-semibold',
                state === 'done' && 'bg-green text-white',
                state === 'active' && 'bg-white border-2 border-ink text-ink',
                state === 'todo' && 'bg-bg-surface border border-line text-ink-4',
              )}
            >
              {state === 'done' ? '✓' : index}
            </span>
            <span
              className={cn(
                'text-[14px] pt-0.5',
                state === 'todo' ? 'text-ink-4' : 'text-ink',
                state === 'active' && 'font-medium',
              )}
            >
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
