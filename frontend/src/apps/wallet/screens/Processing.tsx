import { Button, Card, Notice, StepList } from '@/components/primitives'

export interface ProcessingProps {
  proc: number
  error?: string | null
  onRetry?: () => void
  onEdit?: () => void
}

const STEPS = [
  'Gửi yêu cầu cấp kèm cam kết link secret',
  'Issuer đối chiếu hồ sơ và ký',
  'Nhận chữ ký và kiểm tra credential',
  'Lưu credential vào ví',
]

export function Processing({ proc, error, onRetry, onEdit }: ProcessingProps) {
  const waiting = proc === 2
  return (
    <Card className="w-full max-w-[520px] mt-10">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">
        {error ? 'Chưa cấp được thẻ' : waiting ? 'Đang chờ Issuer duyệt' : 'Đang cấp thẻ'}
      </h1>
      {error ? (
        <Notice className="mt-4">{error}</Notice>
      ) : (
        <p className="text-[14px] text-ink-3 mt-1.5">
          {waiting ? (
            <>
              Hồ sơ đang nằm trong hàng chờ của Issuer.{' '}
              <a className="link" href="/issuer" target="_blank" rel="noreferrer">
                Mở cổng Issuer
              </a>{' '}
              để duyệt.
            </>
          ) : (
            'Giữ trang này mở cho tới khi thẻ vào ví.'
          )}
        </p>
      )}

      {!error && <StepList className="mt-7" steps={STEPS} current={proc === 5 ? 5 : proc} />}

      {(onRetry && error) || (onEdit && (error || waiting)) ? (
        <div className="flex gap-3 mt-7 flex-wrap">
          {error && onRetry && <Button onClick={onRetry}>Gửi lại</Button>}
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              Hủy yêu cầu và sửa hồ sơ
            </Button>
          )}
        </div>
      ) : null}
    </Card>
  )
}
