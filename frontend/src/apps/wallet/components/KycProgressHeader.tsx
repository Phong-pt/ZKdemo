export interface KycProgressHeaderProps {
  step: number
  total: number
  widthPercentOverride?: number
  widthTransitionMs?: number
}

export function KycProgressHeader({ step, total, widthPercentOverride, widthTransitionMs = 400 }: KycProgressHeaderProps) {
  const widthPercent = widthPercentOverride ?? (step / total) * 100
  return (
    <div className="px-8 max-sm:px-5 py-4 border-b border-line-2 flex items-center justify-between gap-4">
      <div className="text-[14px] font-medium">Xác minh căn cước</div>
      <div className="flex items-center gap-3">
        <div className="w-[120px] h-1 bg-line-2 rounded-full overflow-hidden">
          <div className="h-full bg-ink" style={{ width: `${widthPercent}%`, transition: `width ${widthTransitionMs}ms ease` }} />
        </div>
        <span className="text-[13px] text-ink-3 tabular-nums">
          Bước {step}/{total}
        </span>
      </div>
    </div>
  )
}
