import { motion } from 'framer-motion'
import { Button } from '@/components/primitives'
import { PasskeyIcon } from '../screens/PasskeySetup'
import type { PasskeyState } from '../types'

export interface PasskeyModalProps {
  passkey: Exclude<PasskeyState, 'idle'>
  onFinish: () => void
  onCancel: () => void
  mode?: 'create' | 'unlock'
}

const COPY = {
  create: {
    scanning: 'Xác nhận trên thiết bị để tạo passkey.',
    doneTitle: 'Đã tạo passkey',
  },
  unlock: {
    scanning: 'Xác nhận trên thiết bị để mở khóa ví.',
    doneTitle: 'Đã mở khóa ví',
  },
}

export function PasskeyModal({ passkey, onFinish, onCancel, mode = 'create' }: PasskeyModalProps) {
  const copy = COPY[mode]
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-6 bg-ink/45" role="dialog" aria-modal="true">
      <motion.div
        className="panel w-full max-w-[360px] p-7"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
      >
        {passkey === 'scanning' && (
          <div className="flex flex-col items-center text-center">
            <div className="text-ink animate-[breathe_1.6s_ease-in-out_infinite]">
              <PasskeyIcon className="w-14 h-14" />
            </div>
            <div className="font-semibold mt-4">Đang chờ passkey</div>
            <p className="text-[14px] text-ink-3 mt-1">{copy.scanning}</p>
            <Button variant="ghost" size="sm" onClick={onCancel} className="mt-4">
              Hủy
            </Button>
          </div>
        )}

        {passkey === 'done' && (
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full bg-green text-white text-[22px] flex items-center justify-center">✓</div>
            <div className="font-semibold mt-4">{copy.doneTitle}</div>
            <Button onClick={onFinish} className="w-full mt-6">
              Tiếp tục
            </Button>
          </div>
        )}
      </motion.div>
    </div>
  )
}
