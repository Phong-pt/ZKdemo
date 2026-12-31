# CCCD · Tạo proof tại máy, xác minh trên Ethereum

Ba vai độc lập. Không có máy chủ Node, menu hay phiên chạy chung. Mạch Circom biên dịch trên máy. Hợp đồng giữ khóa công khai bên cấp, điều kiện, gốc thu hồi và kết quả. Holder lấy yêu cầu bằng Cast, giữ hồ sơ riêng, tạo proof bằng SnarkJS rồi gửi bằng ví của mình.

```text
Holder ── id ──► Issuer ── credential đã ký (kênh riêng) ──► Holder
Verifier ── setPolicy ──► IdentityGate ── getRequest ──────► Holder
Holder ── verify(A,B,C) ──► IdentityGate ──► Groth16Verifier
Verifier ── isVerified(ví) ──► IdentityGate
Issuer ── revoke ──► IdentityGate ──► phiên bản mới
```

Mô hình học theo [luồng on-chain của Privado ID](https://docs.privado.id/docs/verifier/on-chain-verification/overview/). Mạch và ABI riêng, chưa dùng ví, DID, State Contract hay validator AtomicQuery chính thức. Tài liệu lý thuyết cũ mô tả menu và ABI cũ. Dùng hướng dẫn này để chạy phiên bản hiện tại.

## 1. Chuẩn bị một lần trên máy

Dùng Bash tại thư mục dự án. Mỗi khối lệnh chạy thủ công. Có thể dùng một shell cho các vai khi luyện tập. Nếu tách máy, chuyển địa chỉ hợp đồng, thông tin mạng và bộ WASM/zkey công khai tương ứng cho Holder. Mỗi bên giữ thư mục state riêng.

```bash
umask 077
set -o pipefail
npm install --no-save --no-package-lock circomlib@2.0.5 circomlibjs@0.1.7 snarkjs@0.8.1
mkdir -p build
bin/circom circuits/identity.circom --r1cs --wasm --sym -l node_modules -o build
npx snarkjs r1cs info build/identity.r1cs
```

Nếu R1CS và WASM hiện có đúng mạch, tiếp tục từ đây. Đã có final.ptau phù hợp thì bỏ qua ba lệnh đầu. Đây là thiết lập một người cho demo.

```bash
npx snarkjs powersoftau new bn128 15 build/initial.ptau
npx snarkjs powersoftau contribute build/initial.ptau build/contrib.ptau --name=demo
npx snarkjs powersoftau prepare phase2 build/contrib.ptau build/final.ptau
npx snarkjs powersoftau verify build/final.ptau
npx snarkjs groth16 setup build/identity.r1cs build/final.ptau build/initial.zkey
npx snarkjs zkey contribute build/initial.zkey build/identity.zkey --name=demo
npx snarkjs zkey verify build/identity.r1cs build/final.ptau build/identity.zkey
npx snarkjs zkey export solidityverifier build/identity.zkey contracts/Verifier.sol
```

Xuất lại Verifier.sol trước khi deploy nếu vừa tạo zkey mới. Không cần chạy setup mỗi lần đổi điều kiện hay đổi mạng.

## 2. Chọn mạng và ba ví

**Anvil** · Tự chạy `anvil` trong terminal riêng. Ở terminal Bash thao tác, chọn ba tài khoản đầu của node cục bộ.

```bash
export ETH_RPC_URL=http://127.0.0.1:8545
cast chain-id
mapfile -t wallets < <(cast rpc eth_accounts | node -e 'JSON.parse(require("fs").readFileSync(0)).forEach(x=>console.log(x))')
ISSUER=${wallets[0]}; HOLDER=${wallets[1]}; ADMIN=${wallets[2]}
I=(--unlocked --from "$ISSUER")
H=(--unlocked --from "$HOLDER")
V=(--unlocked --from "$ADMIN")
```

**Sepolia** · Dùng khối này thay khối Anvil. Tự cấu hình SEPOLIA_RPC_URL và ba tài khoản Foundry mã hóa riêng, có Sepolia ETH. Không dùng khóa mẫu của Anvil. Chỉ tiếp tục nếu chain ID là 11155111.

```bash
export ETH_RPC_URL="${SEPOLIA_RPC_URL:?Cần RPC Sepolia}"
cast chain-id
ISSUER=$(cast wallet address --account issuer)
HOLDER=$(cast wallet address --account holder)
ADMIN=$(cast wallet address --account verifier)
I=(--account issuer); H=(--account holder); V=(--account verifier)
```

## 3. Issuer triển khai

`issuer.js init` chỉ tạo khóa ký EdDSA lần đầu, các lần sau đọc lại và in hai tọa độ công khai. Khóa này khác với ví Ethereum trả phí deploy.

```bash
read -r AX AY < <(node src/issuer.js init)
forge create contracts/Verifier.sol:Groth16Verifier --broadcast "${I[@]}"
read -rp 'Dán địa chỉ Deployed to của Groth16Verifier: ' VERIFIER
forge create contracts/IdentityGate.sol:IdentityGate --broadcast "${I[@]}" \
  --constructor-args "$VERIFIER" "$ADMIN" "$AX" "$AY"
read -rp 'Dán địa chỉ Deployed to của IdentityGate: ' GATE
REQ='getRequest(address)(uint256[28],uint256[])'
```

Ghi lại GATE, chain ID và các ví. Chuyển mạng thì deploy lại cả hai hợp đồng. Nếu dùng ví Holder mới, xin cấp lại vì id có chứa địa chỉ ví. Hợp đồng mới bắt đầu bằng gốc rỗng, trạng thái thu hồi không tự chuyển mạng. Dùng khóa bên cấp và chứng nhận riêng cho từng môi trường.

## 4. Holder xin cấp, Issuer ký

Holder gửi duy nhất id cho Issuer. Không gửi holder.key. Trên hai máy, chép giá trị id công khai sang biến ID bên cấp.

```bash
ID=$(node src/holder.js request "$HOLDER")
echo "$ID"
```

Issuer xác nhận hồ sơ giả và nhập một dòng JSON. Cú pháp gồm 5 trường `ten`, `tuoi`, `quoctich`, `cccd`, `sdt`. Tất cả là chuỗi, tuổi 0–150, quốc tịch 2 chữ cái, CCCD 12 số, SĐT 10 số bắt đầu bằng 0. Không dùng dữ liệu thật.

```bash
read -rp 'Nhập hồ sơ JSON: ' PROFILE
CRED=$(printf '%s' "$PROFILE" | node src/issuer.js issue "$ID")
unset PROFILE
echo "$CRED"
```

Ví dụ cách nhập bằng dữ liệu giả do bạn tự chọn, thay các phần trong ngoặc nhọn.

```text
{"ten":"<họ tên>","tuoi":"<tuổi>","quoctich":"<mã>","cccd":"<12 số>","sdt":"<10 số>"}
```

Chuyển riêng tệp CRED cho công dân. Nếu khác máy, đặt CRED bằng đường dẫn đã nhận. Bên cấp giữ bản ghi revNonce để thu hồi đúng chứng nhận. Không sao chép cả thư mục state.

## 5. Verifier đặt yêu cầu công khai

`identity.js` chỉ mã hóa các điều kiện thành ba mảng. Giao dịch từ ADMIN mới thay đổi điều kiện. Mỗi lần đặt thay toàn bộ danh sách, tối đa 8 điều kiện nối AND.

```bash
mapfile -t Q < <(node src/identity.js 'tuoi >= 18' 'quoctich == VN')
cast send "$GATE" 'setPolicy(uint256[8],uint256[8],uint256[8])' "${Q[@]}" "${V[@]}"
cast call "$GATE" "$REQ" "$HOLDER" --json
```

Tuổi dùng ==, !=, >=, <=, >, <. Thuộc tính khác dùng == hoặc !=. Ngưỡng và số đối chiếu lên chain công khai. Tránh yêu cầu tên, CCCD hoặc SĐT. Kiểm tra chính sách trước khi tạo proof.

## 6. Holder đọc yêu cầu từ hợp đồng, tạo witness và proof

`getRequest` trả về 28 tín hiệu và danh sách số hiệu bị thu hồi. Holder dựng đường dẫn Merkle từ danh sách này, kiểm tra lại gốc, ghép dữ liệu riêng tại máy. Không chia sẻ input hay witness.

```bash
cast call "$GATE" "$REQ" "$HOLDER" --json | node src/holder.js input "$HOLDER" "$CRED"
npx snarkjs wtns calculate build/identity_js/identity.wasm state/input.json state/witness.wtns
npx snarkjs wtns check build/identity.r1cs state/witness.wtns
npx snarkjs groth16 prove build/identity.zkey state/witness.wtns build/proof.json build/public.json
cat build/public.json
```

Dừng khi có lỗi, tránh dùng lại tệp từ lần trước. Khi thay đổi chính sách hoặc gốc, đọc lại yêu cầu và làm lại bước 6. Nếu Holder không đủ điều kiện thì mạch không cho tạo witness hợp lệ.

## 7. Holder gửi proof, Verifier đọc kết quả

SnarkJS định dạng A, B, C theo ABI. Lệnh calldata tách ba đối số vì IdentityGate tự dựng 28 tín hiệu từ trạng thái và msg.sender.

```bash
mapfile -t ABC < <(npx snarkjs zkey export soliditycalldata build/public.json build/proof.json | node src/holder.js calldata)
cast send "$GATE" 'verify(uint256[2],uint256[2][2],uint256[2])' "${ABC[@]}" "${H[@]}"
cast call "$GATE" 'isVerified(address)(bool)' "$HOLDER"
```

Kết quả mong đợi là true sau giao dịch hợp lệ. Dùng `cast receipt "$TX_HASH"` với hash vừa nhận để xem blockNumber, gasUsed và status. Chỉ giao dịch Sepolia mới hiện trên [Sepolia Etherscan](https://sepolia.etherscan.io/).

## 8. Issuer thu hồi

Nhập revNonce của hồ sơ cần thu hồi. Lệnh JS tính gốc tiếp theo. Giao dịch mới ghi hiệu lực thu hồi. Nếu gốc đã đổi trong lúc chuẩn bị, đọc lại và tính lại.

```bash
read -rp 'Số hiệu cần thu hồi: ' NONCE
read -r N OLD NEW < <(cast call "$GATE" "$REQ" "$HOLDER" --json | node src/issuer.js revoke "$NONCE")
cast send "$GATE" 'revoke(uint256,uint256,uint256)' "$N" "$OLD" "$NEW" "${I[@]}"
cast call "$GATE" 'isRevoked(uint256)(bool)' "$N"
cast call "$GATE" 'isVerified(address)(bool)' "$HOLDER"
```

Kết quả lần lượt là true và false. Mỗi lần đổi chính sách hoặc gốc, version tăng. Các Holder khác cũng cần tạo proof mới theo gốc hiện tại.

## Phạm vi triển khai

- Một Issuer tin cậy, một chính sách đang hoạt động, một tiến trình cấp tại một thời điểm. Nonce 1–511 để đường dẫn 10 tầng còn một tầng trống. Danh sách thu hồi công khai, phù hợp demo nhỏ. Issuer chịu trách nhiệm cập nhật đúng gốc. Hợp đồng kiểm tra quyền và gốc trước, Holder tính lại cây.
- `state/` chứa khóa thô, bộ đếm, hồ sơ và dữ liệu riêng. Quyền tệp giới hạn ở tài khoản hiện tại, không mã hóa. Dùng dữ liệu giả và ví thử. Không xóa bộ đếm hoặc tái dùng nonce với cùng khóa.
- Ví gắn với chứng nhận. Không có nonce phiên một lần hay ràng buộc chain ID trong mạch. Cùng proof có thể dùng lại khi toàn bộ tín hiệu khớp. Không dùng demo này cho cấp quyền lợi một lần hoặc định danh thật.
