/**
 * Sự kiện nghiệp vụ gắn với một phiên (thread). Chỉ lưu loại sự kiện, thời điểm và metadata công
 * khai như hash, block, tx. Không bao giờ ghi giá trị thuộc tính, nonce hay vật liệu mật mã.
 */
export function pushEvent(item, type, detail = {}) {
  item.events = [...(item.events ?? []), { type, at: Date.now() / 1000, ...detail }].slice(-50)
}
