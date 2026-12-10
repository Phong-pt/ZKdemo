import { motion, useReducedMotion } from 'framer-motion'
import { useId } from 'react'
import { cn } from '@/lib/cn'
import { ascii, mrzLines } from '@/lib/mrz'

export interface IdCardData {
  name: string
  cccd?: string
  dob?: string
  sex?: string
  nationality?: string
  expiry?: string
}

export interface IdCardProps {
  identity: IdCardData
  status?: 'valid' | 'revoked' | 'specimen'
  stamp?: boolean
  stampDelay?: number
  className?: string
}

function Guilloche() {
  const lines = Array.from({ length: 14 }, (_, i) => {
    const amp = 7 + (i % 4) * 2.2
    const phase = i * 0.55
    const y0 = 8 + i * 9.5
    let d = ''
    for (let x = 0; x <= 400; x += 8) {
      const y = y0 + Math.sin(x / 22 + phase) * amp + Math.sin(x / 61 + phase * 2) * 3
      d += `${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`
    }
    return d
  })
  return (
    <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
      {lines.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="var(--color-guilloche)" strokeWidth="0.6" opacity={0.55} />
      ))}
    </svg>
  )
}

function Seal({ animate, delay }: { animate: boolean; delay: number }) {
  const id = useId()
  const reduce = useReducedMotion()
  const motionProps =
    animate && !reduce
      ? {
          initial: { opacity: 0, scale: 1.9, rotate: -32 },
          animate: { opacity: 0.9, scale: 1, rotate: -14 },
          transition: { delay, duration: 0.42, ease: [0.2, 0.9, 0.3, 1.25] as const },
        }
      : { initial: false as const, animate: { opacity: 0.9, scale: 1, rotate: -14 } }
  return (
    <motion.svg
      viewBox="0 0 100 100"
      className="absolute w-[21%] aspect-square"
      style={{ right: '4.5%', top: '25%' }}
      aria-hidden
      {...motionProps}
    >
      <defs>
        <path id={id} d="M50,50 m-35,0 a35,35 0 1,1 70,0 a35,35 0 1,1 -70,0" />
      </defs>
      <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-seal)" strokeWidth="3.2" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="var(--color-seal)" strokeWidth="1.4" />
      <text fill="var(--color-seal)" fontSize="11" fontWeight="700" letterSpacing="2.2" fontFamily="var(--font-sans)">
        <textPath href={`#${id}`}>HUST ★ ĐÃ XÁC THỰC ★</textPath>
      </text>
      <path
        d="M50 33l4.6 10 10.9 1.2-8.1 7.4 2.2 10.7L50 57l-9.6 5.3 2.2-10.7-8.1-7.4 10.9-1.2z"
        fill="var(--color-seal)"
      />
    </motion.svg>
  )
}

function Row({ label, value, mono, wide }: { label: string; value?: string; mono?: boolean; wide?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-ink-3 leading-tight" style={{ fontSize: '2.5cqw' }}>
        {label}
      </div>
      <div
        className={cn('text-ink font-semibold leading-snug whitespace-nowrap', wide && 'truncate', mono && 'font-mono font-medium')}
        style={{ fontSize: mono ? '4cqw' : wide ? '3.4cqw' : '3.1cqw' }}
      >
        {value || '—'}
      </div>
    </div>
  )
}

export function IdCard({ identity, status = 'valid', stamp = false, stampDelay = 0.35, className }: IdCardProps) {
  const revoked = status === 'revoked'
  const initial = ascii(identity.name).split(/\s+/).pop()?.charAt(0) || '?'
  return (
    <div
      className={cn('relative w-full aspect-[85.6/54] [container-type:inline-size] select-none text-left', className)}
      aria-label={`Thẻ căn cước của ${identity.name}`}
      role="img"
    >
      <div
        className={cn(
          'absolute inset-0 overflow-hidden rounded-[4.2cqw] border border-[#bccbc3] bg-[#f1f5ef]',
          revoked && 'grayscale-[.85]',
        )}
        style={{ boxShadow: '0 1px 0 #fff inset, 0 18px 40px -24px rgba(19,35,63,.55)' }}
      >
        <Guilloche />
        <div className="absolute inset-x-0 top-0 h-[17%] bg-ink flex items-center justify-between px-[5cqw]">
          <div className="text-white font-semibold tracking-[0.01em]" style={{ fontSize: '3.6cqw' }}>
            Căn cước công dân
          </div>
          <div className="text-white/70" style={{ fontSize: '2.5cqw' }}>
            {status === 'specimen' ? 'Bản mẫu' : 'Bản số Hust Identify'}
          </div>
        </div>

        <div className="absolute left-[5cqw] top-[24%] w-[19%] aspect-[3/4] rounded-[1.2cqw] bg-[#dbe4dd] border border-[#bccbc3] flex items-center justify-center">
          <span className="text-ink-3 font-semibold" style={{ fontSize: '9cqw' }}>
            {initial}
          </span>
        </div>

        <div className="absolute left-[29%] right-[27%] top-[22%] grid grid-cols-2 gap-x-[2cqw] gap-y-[1.6cqw]">
          <div className="col-span-2">
            <Row label="Số định danh" value={identity.cccd} mono />
          </div>
          <div className="col-span-2">
            <Row label="Họ và tên" value={identity.name.toUpperCase()} wide />
          </div>
          <Row label="Ngày sinh" value={identity.dob} />
          <Row label="Giới tính" value={identity.sex} />
          <Row label="Quốc tịch" value={identity.nationality} />
          <Row label="Có giá trị đến" value={identity.expiry} />
        </div>

        <div
          className="absolute inset-x-0 bottom-0 h-[19%] bg-white/70 border-t border-[#c9d6cf] px-[5cqw] flex flex-col justify-center font-mono text-ink-2 leading-[1.15] tracking-[0.12em] overflow-hidden whitespace-nowrap"
          style={{ fontSize: '2.55cqw' }}
          aria-hidden
        >
          {mrzLines(identity).map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      </div>

      {!revoked && <Seal animate={stamp} delay={stampDelay} />}

      {revoked && (
        <div
          className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 -rotate-[10deg] border-[0.8cqw] border-seal text-seal font-bold tracking-[0.08em] px-[3cqw] py-[0.6cqw] rounded-[1cqw] bg-white/60"
          style={{ fontSize: '6cqw' }}
        >
          ĐÃ THU HỒI
        </div>
      )}
    </div>
  )
}
