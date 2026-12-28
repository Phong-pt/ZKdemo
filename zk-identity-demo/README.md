# Xác thực danh tính bằng ZK proof (Circom + Groth16)

Cài: `npm install`, có `bin/circom`, rồi `npm run setup` (chỉ lần đầu hoặc khi sửa mạch, ~4 phút).

## Demo (terminal 1 để chạy node, terminal 2 gõ lệnh)
    node src/zk.js node       # terminal 1, để nguyên

    node src/zk.js request    # 1. sinh viên nhập thông tin
    node src/zk.js issue      # 2. trường duyệt và ký
    node src/zk.js deploy     #    verifier deploy contract (một lần)
    node src/zk.js policy     # 3. verifier gõ điều kiện
    node src/zk.js prove      # 4. sinh viên tạo proof, gửi contract
    node src/zk.js check      # 5. verifier tra địa chỉ ví

- Thêm / đổi điều kiện: làm lại 3, 4.
- Sinh viên thêm thông tin mới: làm lại 1, 2 (nhập lại cả thông tin cũ).
- Giới hạn: 8 loại thông tin, 8 điều kiện; giá trị là số nguyên dương.
- Làm lại từ đầu: xoá thư mục `state/`; `data/schema.json` giữ danh sách loại thông tin (chỉ thêm vào cuối).
- Bật lại node thì phải chạy lại `deploy` và `policy`.

## Trên Sepolia
Không cần terminal 1. Dùng ví MỚI chỉ để test, có Sepolia ETH. Không ghi khoá vào file.

    export RPC_URL=<RPC Sepolia>
    read -rs PRIVATE_KEY; export PRIVATE_KEY

rồi chạy các lệnh 1-5 như trên. Muốn hai ví riêng thì đặt `VERIFIER_KEY` và `STUDENT_KEY`.

## Giới hạn
- Một máy đóng cả ba vai; thực tế mỗi vai giữ file riêng.
- Chưa có thu hồi, hạn dùng, cây Merkle như iden3.
- Trusted setup một người đóng góp: chỉ để demo.
