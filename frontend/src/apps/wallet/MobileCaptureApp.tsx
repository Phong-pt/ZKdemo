import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Brand } from '@/components/Brand'
import { Button, Notice } from '@/components/primitives'
import { connectSession, type RealtimeSession } from '@/lib/realtimeSession'
import { ocrService, type ParsedCccdFields } from '@/services/ocrService'
import { qrService, type ScannedCccd } from '@/services/qrService'
import { CameraCapture } from './components/CameraCapture'
import type { HandoffEvent } from './handoffProtocol'
import type { IdentityForm } from './types'

type Stage = 'front' | 'review' | 'back' | 'face' | 'done'

const STEP_LABEL: Record<Exclude<Stage, 'done'>, string> = {
  front: 'Bước 1 trên 3',
  review: 'Bước 1 trên 3',
  back: 'Bước 2 trên 3',
  face: 'Bước 3 trên 3',
}

const FIELD_LABELS: [keyof IdentityForm, string][] = [
  ['cccd', 'Số CCCD'],
  ['name', 'Họ và tên'],
  ['dob', 'Ngày sinh'],
  ['sex', 'Giới tính'],
  ['nationality', 'Quốc tịch'],
  ['origin', 'Quê quán'],
  ['residence', 'Nơi thường trú'],
  ['expiry', 'Có giá trị đến'],
]

function readCard(dataUrl: string): Promise<ParsedCccdFields> {
  return ocrService
    .recognizeCccd(dataUrl)
    .then((result) => result.fields)
    .catch(() => ({}))
}

export function MobileCaptureApp() {
  const [params] = useSearchParams()
  const sessionId = params.get('session') ?? ''
  const [stage, setStage] = useState<Stage>('front')
  const [reading, setReading] = useState(false)
  const [fields, setFields] = useState<Partial<IdentityForm>>({})
  const sessionRef = useRef<RealtimeSession<HandoffEvent> | null>(null)
  const detectedRef = useRef<ScannedCccd | null>(null)

  useEffect(() => {
    if (!sessionId) return
    const session = connectSession<HandoffEvent>(sessionId, () => {})
    sessionRef.current = session
    session.send({ type: 'connected' })
    return () => session.close()
  }, [sessionId])

  const onFrame = useCallback((frame: ImageData) => {
    const card = qrService.decodeImageData(frame)
    if (card) detectedRef.current = card
    return card !== null
  }, [])

  const onFrontCaptured = (dataUrl: string) => {
    setReading(true)
    setStage('review')
    const detected = detectedRef.current
    if (detected) {
      setFields({ ...detected, nationality: 'Việt Nam' })
      setReading(false)
      return
    }
    Promise.all([qrService.readCccdQr(dataUrl).catch(() => null), readCard(dataUrl)])
      .then(([card, guessed]) => {
        const merged: Partial<IdentityForm> = { ...guessed, ...(card ?? {}) }
        if (merged.cccd) merged.nationality = 'Việt Nam'
        setFields(merged)
      })
      .finally(() => setReading(false))
  }

  const retake = () => {
    detectedRef.current = null
    setFields({})
    setStage('front')
  }

  const confirmScan = () => {
    sessionRef.current?.send({ type: 'front-captured', fields })
    setStage('back')
  }

  const onBackCaptured = () => {
    sessionRef.current?.send({ type: 'back-captured' })
    setStage('face')
  }

  const onFaceCaptured = () => {
    sessionRef.current?.send({ type: 'face-captured' })
    sessionRef.current?.send({ type: 'done' })
    setStage('done')
  }

  if (!sessionId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <Notice>Liên kết không hợp lệ. Quét lại mã QR trên màn hình ví.</Notice>
      </div>
    )
  }

  const readable = Boolean(fields.cccd)

  return (
    <div className="min-h-screen bg-bg-page text-ink flex flex-col items-center px-5 py-8 gap-6">
      <Brand role="Quét thẻ" className="self-start max-w-[420px] w-full mx-auto" />

      {stage !== 'done' && (
        <div className="w-full max-w-[420px]">
          <div className="eyebrow">{STEP_LABEL[stage]}</div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] mt-1 mb-5">
            {stage === 'front'
              ? 'Quét mặt trước thẻ căn cước'
              : stage === 'review'
                ? 'Kiểm tra thông tin trên thẻ'
                : stage === 'back'
                  ? 'Quét mặt sau thẻ căn cước'
                  : 'Xác thực khuôn mặt'}
          </h1>

          {stage === 'review' ? (
            <div>
              {reading ? (
                <div className="py-20 text-center text-sm text-ink-3">Đang đọc thẻ…</div>
              ) : readable ? (
                <>
                  <div className="panel p-4">
                    <div className="flex flex-col gap-2.5">
                      {FIELD_LABELS.filter(([key]) => fields[key]).map(([key, label]) => (
                        <div key={key} className="flex gap-3 text-[13px] leading-snug">
                          <div className="w-[104px] shrink-0 text-ink-3">{label}</div>
                          <div>{fields[key]}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-3 mt-5">
                    <Button variant="secondary" onClick={retake}>
                      Chụp lại
                    </Button>
                    <Button onClick={confirmScan} className="flex-1">
                      Gửi về máy tính
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center">
                  <div className="font-semibold">Chưa đọc được thẻ</div>
                  <div className="text-[13px] text-ink-3 mt-2 leading-relaxed">
                    Đặt trọn tấm thẻ trong khung, giữ máy chắc tay ở nơi đủ sáng và tránh bóng loá
                    trên mặt thẻ.
                  </div>
                  <Button onClick={retake} className="w-full mt-6">
                    Chụp lại
                  </Button>
                  <Button variant="secondary" onClick={confirmScan} className="w-full mt-3">
                    Bỏ qua, nhập tay trên máy tính
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <CameraCapture
              key={stage}
              facingMode={stage === 'face' ? 'user' : 'environment'}
              frameShape={stage === 'face' ? 'oval' : 'card'}
              hint={stage === 'face' ? 'Khuôn mặt' : stage === 'back' ? 'Mặt sau' : 'Mặt trước'}
              instruction={
                stage === 'face'
                  ? 'Nhìn thẳng vào camera'
                  : 'Đặt trọn tấm thẻ trong khung, máy sẽ tự chụp khi đọc được'
              }
              onFrame={stage === 'front' ? onFrame : undefined}
              onCapture={stage === 'front' ? onFrontCaptured : stage === 'back' ? onBackCaptured : onFaceCaptured}
            />
          )}
        </div>
      )}

      {stage === 'done' && (
        <div className="text-center mt-16">
          <div className="w-14 h-14 rounded-full bg-green text-white text-2xl flex items-center justify-center mx-auto mb-4">
            ✓
          </div>
          <h1 className="text-[22px] font-semibold">Đã quét xong</h1>
          <div className="text-sm text-ink-3 mt-2">Quay lại máy tính để tiếp tục.</div>
        </div>
      )}
    </div>
  )
}
