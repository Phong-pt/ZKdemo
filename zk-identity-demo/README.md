# Demo định danh ZKP trên ba terminal

Mở ba terminal tại thư mục dự án. Trước buổi trình bày, chạy `make setup` **một lần** và đợi lệnh kết thúc. Các dòng Contribution Hash thuộc bước tạo khóa. Máy cần Node.js, npm, Make, OpenSSL, Foundry và `bin/circom`.

| Terminal | Lệnh khởi động | Vai trò |
|---|---|---|
| 1 · Trường | `make issuer` | Khởi động Anvil, triển khai hợp đồng, ký và thu hồi chứng nhận. |
| 2 · Sinh viên | `make holder` | Giữ bí mật, nhận chứng nhận, tạo và gửi proof. |
| 3 · Bên xác minh | `make verifier` | Đặt điều kiện và đọc kết quả từ hợp đồng. |

Đợi terminal 1 hiện `issuer ›` trước khi mở hai vai còn lại. Giữ cả ba cửa sổ mở. Kiểm tra cả ba in cùng địa chỉ IdentityGate và ba địa chỉ ví khác nhau.

## Thao tác trong phiên

| Người thao tác | Lệnh ví dụ | Việc thực hiện |
|---|---|---|
| Sinh viên | `yeucau` | Gửi địa chỉ ví và định danh đã băm tới trường. |
| Trường | `cap gpa=350, credits=120` | Nhập dữ liệu do trường xác nhận, ký, gửi chứng nhận riêng cho sinh viên. |
| Bên xác minh | `dieukien gpa >= 320, credits >= 100` | Công bố các điều kiện trên contract. Mỗi lần nhập thay toàn bộ danh sách. |
| Sinh viên | `xem` | Đọc điều kiện hiện tại từ contract. |
| Sinh viên | `prove` | Tạo proof trên máy. Dùng `proof` nếu muốn xem A, B, C và tín hiệu công khai. |
| Sinh viên | `gui` | Gửi proof cho contract xác minh. |
| Bên xác minh | `xem` | Đọc isVerified, version, revRoot. Dùng `xem 0x...` để tra địa chỉ khác. |
| Trường | `thuhoi` | Cập nhật gốc cây thu hồi. Bên xác minh dùng `xem` để quan sát thay đổi. |

Tự chọn tên và số nguyên dương. Dùng `==`, `!=`, `>=`, `<=`. Dấu phẩy nghĩa là mọi điều kiện phải đúng. Tối đa 8 tên và 8 điều kiện. Dùng dữ liệu giả khi trình chiếu.

Đổi điều kiện bất cứ lúc nào. Sinh viên có thể gửi lại proof cũ hoặc tạo proof mới. Sau khi thu hồi, sinh viên có thể gửi yêu cầu cấp mới. Gõ `thoat` ở trường để kết thúc cả phiên.

## Chạy trên Ethereum Sepolia

Dùng ba ví thử có Sepolia ETH. Trong mỗi terminal, đặt `SEPOLIA_RPC_URL` và hai biến của riêng vai đó. Biến KEYSTORE trỏ đến file ví Foundry mã hóa. PASSWORD_FILE trỏ tới file mật khẩu riêng nằm ngoài dự án.

| Terminal | Biến môi trường | Lệnh |
|---|---|---|
| Trường | `ISSUER_KEYSTORE`, `ISSUER_PASSWORD_FILE`, `VERIFIER_ADDRESS` (địa chỉ công khai của bên xác minh) | `make sepolia` |
| Sinh viên | `HOLDER_KEYSTORE`, `HOLDER_PASSWORD_FILE` | `make holder` |
| Bên xác minh | `VERIFIER_KEYSTORE`, `VERIFIER_PASSWORD_FILE` | `make verifier` |

Mỗi phiên tạo hợp đồng mới. Cả ba tiến trình vẫn chạy trên cùng máy và trao đổi qua socket cục bộ. Chỉ đặt điều kiện, gửi proof và cập nhật gốc cây đi qua blockchain sau khi triển khai. Phiên mô phỏng một sinh viên, không lưu credential khi thoát.
