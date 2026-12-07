# NX Cred · ZKdemo

Ứng dụng định danh có ba vai trò. Issuer xét hồ sơ mẫu và cấp credential. Holder giữ credential trong ví, mở yêu cầu qua QR hoặc liên kết và duyệt chia sẻ. Verifier nhận kết quả xác minh từ một phiên có nonce, hạn sử dụng và trạng thái dùng một lần.

## Chạy và kiểm thử

```sh
npm ci
npm --prefix frontend ci
npm --prefix frontend run build
npm test
npm start
```

Mở ứng dụng tại `http://localhost:8000`. Ở chế độ local khi chưa cấu hình Google Sign-In, dùng tài khoản mẫu trong giao diện Wallet và Verifier. Issuer dùng mã `issuer-demo-local` mặc định hoặc `ISSUER_PORTAL_TOKEN` đã cấu hình. Trình duyệt cần HTTPS hoặc localhost để dùng passkey và camera. Có thể chạy bằng `docker compose up --build --wait` tại cổng mặc định 8090.

1. Mở Wallet, chọn hồ sơ mẫu và gửi yêu cầu. Duyệt từ Issuer rồi quay lại Wallet để nhận credential.
2. Tạo yêu cầu ở Verifier, chọn định dạng và mở liên kết từ QR bằng tài khoản Holder đã nhận credential.
3. Duyệt từ ví. Verifier hiển thị chữ ký đã kiểm tra và các thuộc tính được chia sẻ. Với AnonCreds, chọn tuổi tối thiểu và không chọn trường hiển thị để kiểm thử một proof không tiết lộ giá trị thuộc tính.
4. Thu hồi credential đã nhận tại Issuer. Các yêu cầu mới từ ví đó sẽ bị từ chối trong ứng dụng.

## Hai định dạng trình chứng minh

| Định dạng | Cấp và xác minh | Dữ liệu bên xác minh nhận |
| --- | --- | --- |
| AnonCreds | SDK chính thức, chữ ký CL. Schema 2.0 có trường ngày dạng số để chứng minh đủ tuổi và thẻ chưa hết hạn. Issuer cập nhật CL accumulator và Holder tạo witness khi Verifier yêu cầu không thu hồi. | Chỉ trường được đồng ý chia sẻ và kết quả các điều kiện. Ngưỡng ngày được đánh giá theo múi giờ Việt Nam khi tạo yêu cầu. |
| W3C VC/VP 2.0 | Credo TS ký Data Integrity `eddsa-jcs-2022`. Askar giữ khóa Ed25519. Issuer và Holder có DID key riêng. Verifier kiểm tra issuer tin cậy, hạn VC, chữ ký Holder và challenge của VP. | Họ tên và DID Holder nằm trong VC đã ký. Wallet có thể xuất VC dưới dạng JSON. |

Dữ liệu cũ giữ schema và khóa đã cấp. Để thử tuổi và thu hồi trên máy đã có schema 1.0, khởi động với thư mục `DATA_DIR` mới và cấp credential thử nghiệm mới. Sao lưu `DATA_DIR` cùng khóa cấu hình `CREDO_STORE_KEY` nếu đã đặt biến này. Khi chạy local chưa có biến đó, ứng dụng tạo tệp khóa bên trong thư mục dữ liệu.

Issuer, Holder và Verifier chạy trong cùng deployment. Kiểm tra không thu hồi AnonCreds dùng status list và tệp tails cục bộ. Registry Sepolia tùy chọn công bố schema và credential definition. Giao diện dùng WebSocket JSON-RPC của dự án để trao đổi giữa các vai trò. Quyết định thu hồi áp dụng cho luồng W3C trong NX Cred. Tệp VC đã xuất hiện chưa có status list công khai để bên thứ ba kiểm tra.

## Tài liệu và RAG

```sh
npm run docs:search -- "AnonCreds non-revocation proof"
npm run docs:search -- "Bhutan NDI proof request deep link"
```

Lệnh tra cứu cục bộ đọc các tệp JSONL, ưu tiên từ khóa khớp tiêu đề và trả các đoạn có liên kết nguồn. [Mục lục đặc tả và tài liệu tích hợp](doc%20%2B%20rag/standards/README.md)

Cách tách vai trò, mã liên kết phiên và hai đường đi QR/deep link tham chiếu tài liệu Bhutan NDI. Quy trình cấp, proof và thu hồi đối chiếu với AnonCreds và Aries RFC. [Bhutan NDI](doc%20%2B%20rag/standards/bhutan-ndi/README.md) · [Aries và ACA-Py](doc%20%2B%20rag/standards/aries/README.md) · [W3C EdDSA Cryptosuites](https://www.w3.org/TR/vc-di-eddsa/)
