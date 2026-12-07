import { Button } from '@/components/primitives'
import { IdCard } from '@/components/IdCard'

export interface LandingProps {
  onStartGoogle: () => void
}

const SPECIMEN = {
  name: 'Nguyễn Minh Anh',
  cccd: '001095012345',
  dob: '14/03/1995',
  sex: 'Nữ',
  nationality: 'Việt Nam',
  expiry: '14/03/2035',
}

const FLOW = [
  ['Issuer cấp thẻ', 'Bạn gửi thông tin trên CCCD. Issuer đối chiếu với hồ sơ gốc rồi ký credential vào ví.'],
  ['Bạn giữ thẻ', 'Credential nằm trong ví của tài khoản bạn, được khóa bằng passkey.'],
  ['Chia sẻ có chọn lọc', 'Khi bên xác minh hỏi, bạn thấy họ cần gì và quyết định trường nào được gửi đi.'],
] as const

export function Landing({ onStartGoogle }: LandingProps) {
  return (
    <main className="w-full max-w-[1120px] grid lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] gap-x-16 gap-y-12 items-center pt-10 lg:pt-20">
      <div className="max-w-[540px]">
        <h1 className="text-[44px] max-sm:text-[34px] leading-[1.1] tracking-[-0.025em] font-semibold">
          Giữ căn cước trong ví, chỉ đưa ra phần người khác cần xem.
        </h1>
        <p className="text-[17px] text-ink-3 mt-5 leading-[1.6] max-w-[480px]">
          Cửa hàng cần biết bạn đủ 18 tuổi thì nhận được đúng câu trả lời đó. Ngày sinh, số thẻ và địa chỉ
          vẫn ở lại trong ví.
        </p>
        <Button size="lg" className="mt-8" onClick={onStartGoogle}>
          Đăng nhập để mở ví
        </Button>
      </div>

      <div className="w-full max-w-[500px] justify-self-center lg:justify-self-end">
        <IdCard identity={SPECIMEN} status="specimen" stamp stampDelay={0.5} />
      </div>

      <ol className="lg:col-span-2 grid md:grid-cols-3 gap-8 border-t border-line pt-8 mt-4">
        {FLOW.map(([title, body], i) => (
          <li key={title} className="flex gap-4">
            <span className="text-[28px] leading-none font-semibold text-seal tabular-nums">{i + 1}</span>
            <div>
              <div className="font-semibold">{title}</div>
              <p className="text-[14px] text-ink-3 mt-1 leading-[1.6]">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  )
}
