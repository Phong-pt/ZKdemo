# HƯỚNG DẪN XÂY DỰNG ZK IDENTITY DEMO

## Từ ý tưởng, viết circuit, trusted setup đến xác minh trên Ethereum

Tài liệu thực hành dựa trên mã nguồn của repository này. Bạn có thể đọc tuần tự và mở các file được chỉ rõ để theo dõi. Phần cuối chép lại mã nguồn trọng tâm để tiện tra cứu ngay trong PDF. Các lệnh áp dụng từ thư mục gốc của dự án trên Linux.

### Kết quả cần đạt

Một trường cấp chứng nhận GPA và tín chỉ. Sinh viên chứng minh với smart contract rằng chứng nhận do trường ký, chưa bị thu hồi và thỏa điều kiện, mà không đưa trực tiếp GPA, tín chỉ hay secret lên chain. Bên xác minh đọc kết quả theo địa chỉ ví.

# 1. Chuẩn bị và kiểm tra môi trường

Dự án cần Node.js, npm, OpenSSL, Make, Foundry (`forge`, `cast`, `anvil`), trình biên dịch `bin/circom`, và Solidity compiler do Foundry sử dụng. Thử:

```bash
node --version
npm --version
openssl version
make --version
forge --version
cast --version
anvil --version
./bin/circom --version
```

Nếu `forge` không tìm thấy, kiểm tra thư mục Foundry trong PATH. Makefile của dự án tự thêm `$HOME/.foundry/bin` khi chạy make. Từ gốc dự án:

```bash
make setup
```

Lệnh setup có thể mất vài phút. Lần đầu, script cài `circomlib@2.0.5`, `circomlibjs@0.1.7` và `snarkjs@0.8.1` nếu thiếu, biên dịch circuit và tạo khóa. Nó cần quyền truy cập npm khi chưa có dependencies. Không chạy setup lại một cách tùy tiện nếu đang dùng verifier đã triển khai: việc tạo setup mới sinh bộ khóa mới.

Cấu trúc quan trọng:

```text
circuits/identity.circom          Mạch tổng hợp
circuits/lib/credential.circom    Chứng minh chữ ký
circuits/lib/revocation.circom    Chứng minh chưa bị thu hồi
circuits/lib/query.circom         Điều kiện thuộc tính
src/setup.sh                     Build và trusted setup
src/demo.js                      Chương trình ba vai
contracts/IdentityGate.sol       Contract điều phối
contracts/Verifier.sol           Verifier được sinh tự động
build/identity_js/identity.wasm  Chương trình tính witness
build/identity.zkey              Proving key
```

# 2. Hiểu dữ liệu trước khi code

Ta biểu diễn một credential bằng tám số nguyên không dấu 32 bit. Ví dụ `attrs = [350, 120, 0, 0, 0, 0, 0, 0]`, quy ước `attrs[0]` là GPA nhân 100 và `attrs[1]` là số tín chỉ. Số 0 có nghĩa là không có thuộc tính; chương trình CLI chỉ cho nhập số dương. Tên và đơn vị được ứng dụng quản lý ngoài chain, không được mạch tự hiểu.

Holder sinh số bí mật `secret`, tính `holderId = Poseidon(secret)` và chỉ gửi holderId cho trường. Trường chọn `revNonce`, tính hash `claim = Poseidon(holderId, revNonce, ...attrs)` và ký hash bằng EdDSA Poseidon. Bằng cách này chữ ký ràng buộc thuộc tính, nonce và holderId thành một thông điệp.

Một proof hợp lệ cần witness gồm secret, nonce, attrs, chữ ký và đường dẫn cây. Mạch kiểm tra: secret tạo ra holderId nằm trong claim có chữ ký trường; nonce chưa có trong cây thu hồi; thuộc tính thỏa policy. Root, khóa trường, địa chỉ ví và policy là public input. Địa chỉ ví là challenge cố định, không phải nonce ngẫu nhiên một lần.

# 3. Viết circuit kiểm tra credential

Mở `circuits/lib/credential.circom`. Trước tiên import Poseidon và EdDSA từ circomlib. Khai báo template `Credential(nAttrs)` với secret, nonce, mảng attrs, khóa công khai `(Ax, Ay)` và chữ ký `(R8x, R8y, S)`.

Bước đầu nối secret vào `Poseidon(1)`. Tiếp theo nối `id.out`, nonce và từng thuộc tính vào `Poseidon(nAttrs + 2)`. Với tám thuộc tính, hash claim có mười đầu vào. Cuối cùng truyền `claim.out` làm message `M` cho `EdDSAPoseidonVerifier`, truyền khóa và chữ ký vào các cổng tương ứng, và đặt `enabled <== 1` để bắt buộc kiểm tra.

```circom
component id = Poseidon(1);
id.inputs[0] <== holderSecret;
component claim = Poseidon(nAttrs + 2);
claim.inputs[0] <== id.out;
claim.inputs[1] <== revNonce;
for (var i = 0; i < nAttrs; i++) {
    claim.inputs[i + 2] <== attrs[i];
}
component sig = EdDSAPoseidonVerifier();
sig.enabled <== 1;
sig.Ax <== issuerAx;
sig.Ay <== issuerAy;
sig.R8x <== sigR8x;
sig.R8y <== sigR8y;
sig.S <== sigS;
sig.M <== claim.out;
```

`<==` tạo ràng buộc và tính signal. Proof chỉ nói rằng tồn tại secret và chữ ký phù hợp với khóa công khai; tính đúng đắn của dữ liệu ngoài đời vẫn dựa vào trường. Poseidon và EdDSA trên Baby Jubjub thuận tiện cho circuit số học, đồng thời circomlib/circomlibjs cung cấp hai phía tương thích.

# 4. Viết kiểm tra thu hồi

Mở `circuits/lib/revocation.circom`. Trường duy trì sparse Merkle tree ngoài chuỗi. Cây chứa các nonce đã thu hồi, thay vì chứa toàn bộ credential hợp lệ. Root được đưa lên contract. Khi cấp credential, trường tìm đường dẫn cho nonce chưa nằm trong cây, rồi gửi dữ liệu đường dẫn cho holder.

```circom
component smt = SMTVerifier(nLevels);
smt.enabled <== 1;
smt.fnc <== 1;
smt.root <== root;
smt.siblings <== siblings;
smt.oldKey <== oldKey;
smt.oldValue <== oldValue;
smt.isOld0 <== isOld0;
smt.key <== revNonce;
smt.value <== 0;
```

`fnc = 1` chọn non-membership. `siblings` là các hash anh em trên đường đi; `oldKey`, `oldValue`, `isOld0` xử lý trường hợp cây thưa nén gặp lá khác hoặc nút trống. Không cần tự viết lại phép hash cây: circomlib thực hiện ràng buộc. Quan trọng là root và nonce phải là cùng root/nonce được sử dụng trong các phần còn lại. Dự án cấu hình mười mức; ứng dụng giới hạn nonce tới 1023, không nên coi đây là công thức dung lượng chung cho mọi SMT.

# 5. Viết điều kiện truy vấn

Mở `circuits/lib/query.circom`. Policy gồm ba mảng: `index` chọn thuộc tính, `op` chọn phép so sánh, `value` là ngưỡng. Các mã op: 0 tắt, 1 bằng, 2 khác, 3 lớn hơn hoặc bằng, 4 nhỏ hơn hoặc bằng.

Trong circuit, `index` là signal nên không thể đơn giản dùng như chỉ số mảng JavaScript. `QuinSelector` tính một cờ `IsEqual(index, i)` cho từng i, nhân cờ với `in[i]`, rồi cộng. `found === 1` buộc index trỏ đúng một vị trí. `Condition` chọn thuộc tính, tính đồng thời kết quả các phép rồi chọn kết quả theo op và ép kết quả bằng 1. Điều kiện bật không được dùng thuộc tính 0.

`Num2Bits(32)` kiểm tra ngưỡng trong khoảng 0 đến 2³²−1. Mạch chính kiểm tra từng thuộc tính trong cùng khoảng. Điều này cần thiết vì circuit tính trên trường hữu hạn modulo p; không thể hiểu phép so sánh trường như so sánh số nguyên không bị giới hạn.

Ví dụ GPA >= 320 và credits >= 100:

```text
index = [0,   1,   0, 0, 0, 0, 0, 0]
op    = [3,   3,   0, 0, 0, 0, 0, 0]
value = [320, 100, 0, 0, 0, 0, 0, 0]
```

Hai điều kiện bật là phép AND; sáu slot còn lại tắt. Circuit không hỗ trợ OR hoặc số âm.

# 6. Ghép mạch và xác định public input

Mở `circuits/identity.circom`. Tạo component `Credential(8)`, `NotRevoked(10)` và tám `Condition(8)`. Nối cùng `revNonce` cho credential và cây; nếu dùng hai nonce riêng thì người tạo proof có thể chứng minh chữ ký của credential này nhưng tình trạng thu hồi của credential khác.

Khai báo input công khai tại `component main`:

```circom
component main {public [issuerAx, issuerAy, revRoot, challenge,
                        condIndex, condOp, condValue]}
    = Identity(8, 8, 10);
```

Thứ tự là issuerAx, issuerAy, revRoot, challenge, tám index, tám op, tám value: tổng cộng 28 signal. Những input còn lại là private. Contract phải dựng public input đúng thứ tự này.

Mạch còn tính `challengeSq <== challenge * challenge` để ràng buộc challenge. Địa chỉ không liên hệ toán học với secret ở đây: `IdentityGate` lấy challenge từ `msg.sender`, còn blockchain xác thực giao dịch của người gửi. Proof có thể được gửi lại bởi cùng địa chỉ nếu các public input khớp; version của contract không nằm trong proof.

# 7. Biên dịch, trusted setup và sinh verifier

`src/setup.sh` là nguồn chính xác cho quy trình trong dự án. Phần dưới giải thích từng lệnh bằng một thư mục tạm riêng. Để chạy dự án thông thường, dùng `make setup`; không cần chạy lại các lệnh dưới. Khi tự thử các lệnh này, tạo ra một bộ setup mới, không tự động tương thích với verifier hoặc proving key cũ.

```bash
TMP_SETUP=$(mktemp -d)
SNARK=node_modules/.bin/snarkjs
./bin/circom circuits/identity.circom --r1cs --wasm \
  -l node_modules -o "$TMP_SETUP"
```

Circom sinh R1CS mô tả ràng buộc và WASM tính witness. Chương trình tính witness không tự thay thế ràng buộc: việc kiểm chứng dựa trên R1CS.

Phase 1: tạo và đóng góp Powers of Tau, rồi chuẩn bị cho phase 2:

```bash
"$SNARK" powersoftau new bn128 15 "$TMP_SETUP/initial.ptau"
"$SNARK" powersoftau contribute "$TMP_SETUP/initial.ptau" \
  "$TMP_SETUP/contrib.ptau" --name=demo -e="$(openssl rand -hex 32)"
"$SNARK" powersoftau prepare phase2 "$TMP_SETUP/contrib.ptau" \
  "$TMP_SETUP/final.ptau"
```

Phase 2: gắn setup với R1CS, đóng góp cho zkey, xuất verifier:

```bash
"$SNARK" groth16 setup "$TMP_SETUP/identity.r1cs" \
  "$TMP_SETUP/final.ptau" "$TMP_SETUP/initial.zkey"
"$SNARK" zkey contribute "$TMP_SETUP/initial.zkey" \
  "$TMP_SETUP/identity.zkey" --name=demo -e="$(openssl rand -hex 32)"
"$SNARK" zkey export solidityverifier "$TMP_SETUP/identity.zkey" \
  "$TMP_SETUP/Verifier.sol"
```

Tham số `15` là cấu hình bậc Powers of Tau của script; không phải độ sâu cây thu hồi. File `.zkey` phục vụ prover; `Verifier.sol` chứa verification key dùng kiểm tra proof. File WASM, zkey, circuit và verifier phải là cùng một bộ. Script thực tế dùng thư mục tạm, sau đó đưa WASM và zkey vào `build/`, verifier vào `contracts/`.

Đây là ceremony một bên cho demo. Trusted setup Groth16 phụ thuộc giả định rằng bí mật của ít nhất một contribution trung thực không bị giữ lại, và các bước ceremony được thực hiện/kiểm chứng đúng. Mã demo không xây dựng ceremony nhiều bên hay quy trình kiểm chứng production. Không sử dụng các tham số demo như setup sản xuất.

Script bỏ qua build nếu đã có đủ artifact và không thấy circuit mới hơn WASM. Cơ chế cache này không kiểm tra hash hay chứng minh các file khớp nhau. Lưu giữ artifact và phiên bản cùng nhau nếu cần tái lập.

# 8. Viết smart contract

## 8.1 Verifier được sinh tự động

`contracts/Verifier.sol` do snarkjs tạo ra. Hàm `verifyProof` nhận ba điểm proof và mảng 28 public signals. Nó kiểm tra các input thuộc scalar field, kết hợp các điểm verification key IC với input rồi dùng precompile đường cong/pairing để kiểm tra Groth16. Không sửa các hằng số key thủ công. Mỗi lần setup mới có thể sinh verifier khác.

## 8.2 IdentityGate điều phối nghiệp vụ

Mở `contracts/IdentityGate.sol`. Constructor lưu verifier, khóa công khai EdDSA, issuer và policyAdmin. Hai vai quản trị phải khác nhau. `setPolicy` chỉ cho policyAdmin gọi và ghi đè toàn bộ điều kiện. `setRevocationRoot` chỉ cho issuer gọi. Cả hai tăng `version` để vô hiệu hóa kết quả trước đó.

Đoạn quan trọng của `verify`:

```solidity
require(hasPolicy, "no policy");
uint256[28] memory pub;
pub[0] = issuerAx;
pub[1] = issuerAy;
pub[2] = revRoot;
pub[3] = uint256(uint160(msg.sender));
for (uint256 i = 0; i < 8; i++) {
    pub[4 + i] = condIndex[i];
    pub[12 + i] = condOp[i];
    pub[20 + i] = condValue[i];
}
require(verifier.verifyProof(a, b, c, pub), "invalid proof");
verifiedVersion[msg.sender] = version;
```

Contract lấy public input từ trạng thái hiện tại và người gửi thay vì tin một mảng do holder gửi. `isVerified(user)` so sánh version đã ghi với version hiện tại. Vì version bắt đầu tại 1 còn mapping mặc định là 0, người chưa xác minh trả về false.

Chú ý: contract không tự kiểm tra issuer có tạo root đúng không, không xác thực ý nghĩa tên thuộc tính, không kiểm tra policy hợp lệ khi ghi và không phát event nghiệp vụ. Khóa issuer và verifier immutable sau khi triển khai.

# 9. Viết chương trình issuer, holder và verifier

Trong `src/demo.js`, `buildEddsa`, `buildPoseidon` và `newMemEmptyTrie` cung cấp mật mã/cây phía JavaScript. `groth16.fullProve` tạo proof, `cast` tương tác contract, `forge create` triển khai contract. Ba terminal giao tiếp qua Unix socket cục bộ `build/issuer.sock`, kể cả khi dùng Sepolia.

## 9.1 Issuer

Sinh khóa EdDSA bằng `randomBytes(32)`, dùng `eddsa.prv2pub` lấy khóa công khai; tạo cây rỗng. Sau khi holder gửi holderId, issuer chuyển tên và giá trị thành tám slot, tăng nonce, tìm non-membership path, rồi ký:

```js
const path = await tree.find(++nonce);
const sig = eddsa.signPoseidon(key, poseidon([request, nonce, ...attrs]));
```

Issuer gửi credential, chữ ký và path cho holder. Khi thu hồi, gọi `tree.insert(nonce, 1)` rồi `setRevocationRoot`. Nếu giao dịch thất bại, code thử xóa nonce đã thêm khỏi cây trong bộ nhớ.

## 9.2 Holder

Holder sinh `randomBytes(31)` làm secret và gửi `Poseidon(secret)` cho issuer. Khi nhận credential, holder thêm secret và `challenge = BigInt(signer.address)` vào input. Khi chạy `prove`, chương trình kiểm tra root đang lưu có khớp root on-chain, đọc policy và gọi:

```js
const result = await groth16.fullProve(
  { ...input, ...conditions }, wasm, zkey
);
```

Kết quả gồm `proof` và `publicSignals`. Khi `gui`, snarkjs chuyển proof sang định dạng calldata Solidity; contract tự xây public signals từ trạng thái. Credential và secret chỉ sống trong bộ nhớ của tiến trình demo.

## 9.3 Verifier

Verifier nhập policy theo tên, CLI chuyển tên thành index và gửi `setPolicy`. Verifier gọi `xem` để đọc policy, root, version và `isVerified`. Policy đổi giữa lúc tạo và gửi proof có thể khiến proof không còn phù hợp.

# 10. Chạy thử từng bước

Mở ba terminal tại gốc dự án. Chạy `make setup` trước, đợi hoàn tất. Nếu dự án đã có artifact tương ứng thì script dùng cache.

Terminal 1:

```text
make issuer
```

Đợi hiện `issuer ›`. Terminal 2 chạy `make holder`, terminal 3 chạy `make verifier`. Kiểm tra cả ba in cùng địa chỉ IdentityGate và ba địa chỉ ví khác nhau.

Trong terminal holder:

```text
yeucau
```

Trong terminal issuer:

```text
cap gpa=350, credits=120
```

Trong terminal verifier:

```text
dieukien gpa >= 320, credits >= 100
```

Trong holder:

```text
xem
prove
proof
gui
```

`proof` cho thấy ba điểm proof và public signals; không nên đăng credential hoặc secret để debug. Sau `gui`, terminal báo giao dịch và `isVerified true`. Verifier chạy `xem` để đọc lại trạng thái.

Thử đổi policy thành `dieukien gpa >= 360`. Version tăng, `isVerified` cũ chuyển false. Proof cũ thường bị từ chối với policy khác; tạo proof mới không thành công vì 350 không đạt 360. Đổi lại policy phù hợp và tạo proof. Chạy `thuhoi` ở issuer: root và version thay đổi, kết quả cũ mất hiệu lực; holder nhận thông báo thu hồi.

Khi thử thất bại, đọc lỗi và kiểm tra đã chạy issuer trước chưa, đã cấp credential và đặt policy chưa, root của holder có khớp on-chain không, ba terminal có cùng contract không, các artifact có cùng setup không. `invalid proof` có thể do proof không khớp policy/root/người gửi hiện tại hoặc do artifact không tương ứng.

# 11. Lý thuyết và đánh đổi

ZK cho phép chứng minh tồn tại witness thỏa ràng buộc mà không công khai witness, theo các giả định của hệ. R1CS biến computation thành các ràng buộc đại số trên trường hữu hạn. Groth16 cho proof gồm ba điểm và xác minh bằng pairing; đổi lại cần trusted setup riêng cho circuit. Poseidon phù hợp circuit số học; EdDSA Poseidon cho phép kiểm tra chữ ký trường bên trong circuit; SMT cho phép chứng minh nonce không nằm trong danh sách thu hồi chỉ với root và đường dẫn.

Iden3 cung cấp hệ sinh thái gồm Circom, circomlib, snarkjs và nhiều cấu trúc/giao thức định danh. Demo này dùng primitive của hệ sinh thái, không triển khai đầy đủ DID, identity state ba cây, GIST, schema hay state transition iden3. Đừng nhầm claim hash tự thiết kế ở đây với credential tương thích đầy đủ giao thức iden3.

Rủi ro cần hiểu: issuer có thể ký dữ liệu sai hoặc đưa root tùy ý; secret có thể bị chia sẻ; ví, policy và kết quả là công khai; nhiều truy vấn ngưỡng có thể suy ra giá trị; địa chỉ cố định không ngăn replay cùng public input; schema chỉ được chia sẻ ngoài chuỗi; cây và credential mất khi thoát; chưa có audit, phục hồi khóa, expiration hay cập nhật path tổng quát. Đây là demo học tập.

# 12. Tài liệu tham khảo

Circom: https://docs.circom.io/getting-started/proving-circuits/
Iden3 key concepts: https://docs.iden3.io/basics/key-concepts/
Iden3 identity state: https://docs.iden3.io/getting-started/identity/identity-state/
Iden3 protocol: https://docs.iden3.io/protocol/spec/
snarkjs: https://www.npmjs.com/package/snarkjs

# Phụ lục: mã nguồn tham khảo

Các phần sau là bản chụp nội dung file trong repository tại thời điểm tạo PDF. Đọc cùng các chương giải thích ở trên.

## circuits/lib/credential.circom

```
pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/eddsaposeidon.circom";

// Kiểm tra quyền sở hữu và chữ ký của trường
template Credential(nAttrs) {
    signal input holderSecret;
    signal input revNonce;
    signal input attrs[nAttrs];
    signal input issuerAx;
    signal input issuerAy;
    signal input sigR8x;
    signal input sigR8y;
    signal input sigS;

    // holderId = Poseidon(holderSecret): chỉ người biết secret mới dùng được
    component id = Poseidon(1);
    id.inputs[0] <== holderSecret;

    // claim = Poseidon(holderId, revNonce, các thuộc tính)
    component claim = Poseidon(nAttrs + 2);
    claim.inputs[0] <== id.out;
    claim.inputs[1] <== revNonce;
    for (var i = 0; i < nAttrs; i++) {
        claim.inputs[i + 2] <== attrs[i];
    }

    // Chữ ký EdDSA của trường trên claim
    component sig = EdDSAPoseidonVerifier();
    sig.enabled <== 1;
    sig.Ax <== issuerAx;
    sig.Ay <== issuerAy;
    sig.R8x <== sigR8x;
    sig.R8y <== sigR8y;
    sig.S <== sigS;
    sig.M <== claim.out;
}

```

## circuits/lib/revocation.circom

```
pragma circom 2.1.6;

include "circomlib/circuits/smt/smtverifier.circom";

// Trường giữ một cây Merkle thưa chứa số hiệu các credential ĐÃ THU HỒI.
// Sinh viên chứng minh số hiệu của mình KHÔNG nằm trong cây.
template NotRevoked(nLevels) {
    signal input root;
    signal input revNonce;
    signal input siblings[nLevels];
    signal input oldKey;     // lá đang nằm ở vị trí của revNonce (nếu có)
    signal input oldValue;
    signal input isOld0;     // 1 = vị trí đó trống

    component smt = SMTVerifier(nLevels);
    smt.enabled <== 1;
    smt.fnc <== 1;           // 1 = chứng minh KHÔNG có trong cây
    smt.root <== root;
    smt.siblings <== siblings;
    smt.oldKey <== oldKey;
    smt.oldValue <== oldValue;
    smt.isOld0 <== isOld0;
    smt.key <== revNonce;
    smt.value <== 0;
}

```

## circuits/lib/query.circom

```
pragma circom 2.1.6;

include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/bitify.circom";

// out = in[index]  (RareSkills: quin-selector)
template QuinSelector(n) {
    signal input in[n];
    signal input index;
    signal output out;

    component eq[n];
    signal picked[n];
    var found = 0;
    var sum = 0;
    for (var i = 0; i < n; i++) {
        eq[i] = IsEqual();
        eq[i].in <== [index, i];
        picked[i] <== eq[i].out * in[i];
        found += eq[i].out;
        sum += picked[i];
    }
    found === 1;   // index phải nằm trong 0..n-1
    out <== sum;
}

// Một điều kiện: attrs[index] <op> value
// op: 0 = bỏ qua, 1 = ==, 2 = !=, 3 = >=, 4 = <=
template Condition(nAttrs) {
    signal input attrs[nAttrs];
    signal input index;
    signal input op;
    signal input value;

    component sel = QuinSelector(nAttrs);
    sel.in <== attrs;
    sel.index <== index;
    signal attr <== sel.out;

    component valueBits = Num2Bits(32);
    valueBits.in <== value;

    // attr = 0 nghĩa là "không có": điều kiện đang bật thì không được dùng
    signal isOff <== IsZero()(op);
    signal isMissing <== IsZero()(attr);
    (1 - isOff) * isMissing === 0;

    // Tính sẵn kết quả của mọi phép so sánh
    signal eq <== IsEqual()([attr, value]);
    signal ge <== GreaterEqThan(32)([attr, value]);
    signal le <== LessEqThan(32)([attr, value]);
    var results[5] = [1, eq, 1 - eq, ge, le];

    // Ép kết quả của phép được chọn bằng 1  (RareSkills: indicate-then-constrain)
    component isOp = QuinSelector(5);
    for (var k = 0; k < 5; k++) {
        isOp.in[k] <== results[k];
    }
    isOp.index <== op;
    isOp.out === 1;
}

```

## circuits/identity.circom

```
pragma circom 2.1.6;

include "circomlib/circuits/bitify.circom";
include "lib/credential.circom";
include "lib/revocation.circom";
include "lib/query.circom";

// Chứng minh: "tôi có credential do trường ký, chưa bị thu hồi, và thoả điều kiện"
template Identity(nAttrs, nConds, nLevels) {
    // CÔNG KHAI: contract biết
    signal input issuerAx;            // khoá công khai của trường
    signal input issuerAy;
    signal input revRoot;             // gốc cây thu hồi
    signal input challenge;           // địa chỉ ví sinh viên
    signal input condIndex[nConds];   // điều kiện: thuộc tính thứ mấy
    signal input condOp[nConds];      //            phép so sánh nào
    signal input condValue[nConds];   //            so với giá trị nào

    // BÍ MẬT: chỉ sinh viên biết
    signal input holderSecret;
    signal input revNonce;            // số hiệu credential
    signal input attrs[nAttrs];       // năm sinh, GPA...
    signal input sigR8x;              // chữ ký của trường
    signal input sigR8y;
    signal input sigS;
    signal input siblings[nLevels];   // đường đi trong cây thu hồi
    signal input oldKey;
    signal input oldValue;
    signal input isOld0;

    // 1. Credential đúng là của tôi và do trường ký
    component cred = Credential(nAttrs);
    cred.holderSecret <== holderSecret;
    cred.revNonce <== revNonce;
    cred.attrs <== attrs;
    cred.issuerAx <== issuerAx;
    cred.issuerAy <== issuerAy;
    cred.sigR8x <== sigR8x;
    cred.sigR8y <== sigR8y;
    cred.sigS <== sigS;

    // 2. Credential chưa bị thu hồi
    component rev = NotRevoked(nLevels);
    rev.root <== revRoot;
    rev.revNonce <== revNonce;
    rev.siblings <== siblings;
    rev.oldKey <== oldKey;
    rev.oldValue <== oldValue;
    rev.isOld0 <== isOld0;

    // 3. Thuộc tính là số 32 bit (bắt buộc trước khi so sánh >= <=)
    component bits[nAttrs];
    for (var i = 0; i < nAttrs; i++) {
        bits[i] = Num2Bits(32);
        bits[i].in <== attrs[i];
    }

    // 4. Thoả mọi điều kiện
    component cond[nConds];
    for (var j = 0; j < nConds; j++) {
        cond[j] = Condition(nAttrs);
        cond[j].attrs <== attrs;
        cond[j].index <== condIndex[j];
        cond[j].op <== condOp[j];
        cond[j].value <== condValue[j];
    }

    // 5. Gắn proof với ví người gửi
    signal challengeSq;
    challengeSq <== challenge * challenge;
}

// 8 thuộc tính, 8 điều kiện, cây thu hồi 10 tầng (tối đa 1023 credential)
component main {public [issuerAx, issuerAy, revRoot, challenge, condIndex, condOp, condValue]}
    = Identity(8, 8, 10);

```

## contracts/IdentityGate.sol

```
// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.0 <0.9.0;

import "./Verifier.sol";

contract IdentityGate {
    Groth16Verifier public immutable verifier;
    address public immutable issuer;
    address public immutable policyAdmin;
    uint256 public immutable issuerAx;
    uint256 public immutable issuerAy;
    uint256 public revRoot;             // gốc cây thu hồi

    uint256[8] private condIndex;
    uint256[8] private condOp;
    uint256[8] private condValue;
    bool public hasPolicy;

    uint256 public version = 1;         // tăng khi đổi điều kiện hoặc thu hồi
    mapping(address => uint256) private verifiedVersion;

    constructor(Groth16Verifier _verifier, address _policyAdmin, uint256 _issuerAx, uint256 _issuerAy, uint256 _revRoot) {
        verifier = _verifier;
        require(_policyAdmin != address(0) && _policyAdmin != msg.sender, "invalid policy admin");
        issuer = msg.sender;
        policyAdmin = _policyAdmin;
        issuerAx = _issuerAx;
        issuerAy = _issuerAy;
        revRoot = _revRoot;
    }

    function setPolicy(uint256[8] calldata _index, uint256[8] calldata _op, uint256[8] calldata _value) external {
        require(msg.sender == policyAdmin, "only verifier");
        condIndex = _index;
        condOp = _op;
        condValue = _value;
        hasPolicy = true;
        version++;
    }

    function setRevocationRoot(uint256 _revRoot) external {
        require(msg.sender == issuer, "only issuer");
        revRoot = _revRoot;
        version++;
    }

    function getPolicy() external view returns (uint256[8] memory, uint256[8] memory, uint256[8] memory) {
        return (condIndex, condOp, condValue);
    }

    function verify(uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c) external {
        require(hasPolicy, "no policy");
        // Contract tự dựng public input, đúng thứ tự khai báo trong mạch
        uint256[28] memory pub;
        pub[0] = issuerAx;
        pub[1] = issuerAy;
        pub[2] = revRoot;
        pub[3] = uint256(uint160(msg.sender));
        for (uint256 i = 0; i < 8; i++) {
            pub[4 + i] = condIndex[i];
            pub[12 + i] = condOp[i];
            pub[20 + i] = condValue[i];
        }
        require(verifier.verifyProof(a, b, c, pub), "invalid proof");
        verifiedVersion[msg.sender] = version;
    }

    function isVerified(address user) external view returns (bool) {
        return verifiedVersion[user] == version;
    }
}

```

## src/setup.sh

```
#!/usr/bin/env bash
# Trusted setup một bên, chỉ dùng cho demo.
set -euo pipefail
cd "$(dirname "$0")/.."
snark=node_modules/.bin/snarkjs
if [[ ! -x "$snark" || ! -d node_modules/circomlibjs || ! -d node_modules/circomlib ]]; then
  npm install --prefix "$PWD" --no-save --no-package-lock --no-audit --no-fund \
    circomlib@2.0.5 circomlibjs@0.1.7 snarkjs@0.8.1
fi

wasm=build/identity_js/identity.wasm
if [[ -s "$wasm" && -s build/identity.zkey && -s contracts/Verifier.sol ]] &&
   [[ -z "$(find circuits -name '*.circom' -newer "$wasm" -print -quit)" ]]; then
  exit 0
fi

echo "Đang biên dịch mạch và tạo khóa Groth16. Lần đầu mất vài phút."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
bin/circom circuits/identity.circom --r1cs --wasm -l node_modules -o "$tmp"
"$snark" powersoftau new bn128 15 "$tmp/initial.ptau"
"$snark" powersoftau contribute "$tmp/initial.ptau" "$tmp/contrib.ptau" --name=demo -e="$(openssl rand -hex 32)"
"$snark" powersoftau prepare phase2 "$tmp/contrib.ptau" "$tmp/final.ptau"
"$snark" groth16 setup "$tmp/identity.r1cs" "$tmp/final.ptau" "$tmp/initial.zkey"
"$snark" zkey contribute "$tmp/initial.zkey" "$tmp/identity.zkey" --name=demo -e="$(openssl rand -hex 32)"
"$snark" zkey export solidityverifier "$tmp/identity.zkey" "$tmp/Verifier.sol"

mkdir -p build/identity_js
mv "$tmp/Verifier.sol" contracts/Verifier.sol
mv "$tmp/identity.zkey" build/
mv "$tmp/identity_js/identity.wasm" "$wasm"

```

## src/demo.js

```
// Một phiên, một trường và một sinh viên. Chỉ public signals và proof đi vào bước xác minh.
const { spawn, execFileSync } = require("node:child_process");
const { createInterface } = require("node:readline");
const { randomBytes } = require("node:crypto");
const { chmodSync, existsSync } = require("node:fs");
const net = require("node:net");
const { once } = require("node:events");
const { buildEddsa, buildPoseidon, newMemEmptyTrie } = require("circomlibjs");
const { groth16 } = require("snarkjs");

const mode = process.argv[2];
const role = ["holder", "verifier"].includes(mode) ? mode : "issuer";
const socket = "build/issuer.sock";
const wasm = "build/identity_js/identity.wasm", zkey = "build/identity.zkey";
const verifyMethod = "verify(uint256[2],uint256[2][2],uint256[2])";
const names = []; // Vị trí thuộc tính được giữ nguyên trong cả phiên.
const operators = ["", "==", "!=", ">=", "<="];
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const lines = terminal[Symbol.asyncIterator]();
terminal.on("SIGINT", () => exit());
function notify(text) {
  console.log("\n" + text);
  if (terminal.terminal) terminal.prompt(true);
}
let anvil, server, signer, gate, admin, student;
const peers = new Map();
const sendTo = (peer, data) => peer.write(JSON.stringify(data) + "\n");

function exit(code = 0) {
  server?.close();
  anvil?.kill();
  process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => exit());
async function ask(prompt) {
  terminal.setPrompt(prompt);
  terminal.prompt();
  const { value, done } = await lines.next();
  if (done) exit();
  return value.trim();
}

// Foundry: chọn mạng, triển khai, gọi hợp đồng.
function run(tool, ...args) {
  return execFileSync(tool, args, { encoding: "utf8", timeout: 120000,
    stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function wallet(role) {
  const key = process.env[role + "_KEYSTORE"];
  const password = process.env[role + "_PASSWORD_FILE"];
  if (!key || !password) throw Error("Thiếu " + role + "_KEYSTORE hoặc " + role + "_PASSWORD_FILE");
  const args = ["--keystore", key, "--password-file", password];
  return { address: run("cast", "wallet", "address", ...args), args };
}

async function startChain() {
  if (mode === "sepolia") {
    process.env.ETH_RPC_URL = process.env.SEPOLIA_RPC_URL || "";
    if (!process.env.ETH_RPC_URL || run("cast", "chain-id") !== "11155111") throw Error("Kiểm tra SEPOLIA_RPC_URL.");
    signer = wallet("ISSUER");
    admin = process.env.VERIFIER_ADDRESS;
    if (!/^0x[0-9a-f]{40}$/i.test(admin)) throw Error("Thiếu VERIFIER_ADDRESS.");
    if (await ask("Triển khai trên Sepolia bằng ETH thử nghiệm? [y/n] › ") !== "y") exit();
    return;
  }
  anvil = spawn("anvil", ["--host", "127.0.0.1", "--port", "0", "--accounts", "3"],
    { stdio: ["ignore", "pipe", "inherit"] });
  anvil.on("error", err => { console.error(err.message); exit(1); });
  const output = createInterface({ input: anvil.stdout });
  for await (const line of output) {
    const match = line.match(/Listening on (127\.0\.0\.1:\d+)/);
    if (!match) continue;
    process.env.ETH_RPC_URL = "http://" + match[1];
    const accounts = JSON.parse(run("cast", "rpc", "eth_accounts"));
    signer = localWallet(accounts[0]);
    admin = accounts[2];
    anvil.stdout.resume();
    return;
  }
  throw Error("Không mở được Anvil.");
}
const localWallet = address => ({ address, args: ["--unlocked", "--from", address] });

function deploy(contract, ...params) {
  const solc = process.argv[3] ? ["--use", process.argv[3]] : [];
  const args = params.length ? ["--constructor-args", ...params] : [];
  return JSON.parse(run("forge", "create", contract, "--broadcast", "--json",
    ...signer.args, ...solc, ...args)).deployedTo;
}
function send(method, ...args) {
  const tx = JSON.parse(run("cast", "send", ...signer.args, "--json", gate, method, ...args));
  if (BigInt(tx.status) !== 1n) throw Error("Giao dịch thất bại");
  console.log("tx", tx.transactionHash, "• block", Number(tx.blockNumber), "• gas", Number(tx.gasUsed));
}
const call = (method, ...args) => run("cast", "call", gate, method, ...args);
const help = {
  issuer: "cap ten=so, ...  |  thuhoi  |  xem  |  thoat",
  holder: "yeucau  |  prove  |  proof  |  gui  |  xem  |  thoat",
  verifier: "dieukien ten >= so, ...  |  xem [dia_chi_vi]  |  thoat"
};

function parse(text, pattern) {
  const rows = text.split(",").map(s => s.trim().match(pattern));
  if (rows.length > 8 || rows.some(m => !m || +m.at(-1) < 1 || +m.at(-1) > 0xffffffff))
    throw Error("Nhập 1–8 mục, số nguyên dương 32 bit. Gõ help để xem cú pháp.");
  return rows;
}
function attributes(text) {
  const rows = parse(text, /^([A-Za-z]\w*)\s*=\s*(\d+)$/);
  const attrs = new Map(rows.map(([, name, value]) => [name, +value]));
  const schema = [...new Set([...names, ...attrs.keys()])];
  if (attrs.size !== rows.length || schema.length > 8) throw Error("Tối đa 8 tên khác nhau trong phiên.");
  names.splice(0, names.length, ...schema);
  return Array.from({ length: 8 }, (_, i) => attrs.get(names[i]) ?? 0);
}
function policy(text) {
  const rows = parse(text, /^(\w+)\s*(==|!=|>=|<=)\s*(\d+)$/);
  const index = Array(8).fill(0), op = Array(8).fill(0), value = Array(8).fill(0);
  rows.forEach(([, name, operator, n], i) => {
    if (!names.includes(name)) throw Error("Tên chưa được cấp trong phiên: " + name);
    index[i] = names.indexOf(name);
    op[i] = operators.indexOf(operator);
    value[i] = +n;
  });
  send("setPolicy(uint256[8],uint256[8],uint256[8])",
    ...[index, op, value].map(a => JSON.stringify(a)));
}
function readPolicy() {
  const [condIndex, condOp, condValue] = JSON.parse(call("getPolicy()(uint256[8],uint256[8],uint256[8])", "--json"));
  return { condIndex, condOp, condValue };
}
function status(address = student) {
  const { condIndex, condOp, condValue } = readPolicy();
  const rules = condOp.flatMap((op, i) => +op ? [names[condIndex[i]] + " " + operators[op] + " " + condValue[i]] : []);
  console.log("policy", rules.join(", ") || "∅", "• version", call("version()(uint256)"));
  console.log("revRoot", call("revRoot()(uint256)").split(" ")[0]);
  if (address) console.log(address, "isVerified", call("isVerified(address)(bool)", address));
}

async function prove(input) {
  if (call("revRoot()(uint256)").split(" ")[0] !== input.revRoot)
    throw Error("Gốc thu hồi đã thay đổi. Cần đường dẫn Merkle mới.");
  if (call("hasPolicy()(bool)") !== "true") throw Error("Chưa đặt điều kiện.");
  const conditions = readPolicy();
  const start = performance.now();
  const result = await groth16.fullProve({ ...input, ...conditions }, wasm, zkey);
  console.log("Groth16 •", result.publicSignals.length, "public signals •", Math.round(performance.now()-start), "ms");
  return result;
}
async function verify({ proof, publicSignals }) {
  const data = await groth16.exportSolidityCallData(proof, publicSignals);
  const args = JSON.parse("[" + data + "]").slice(0, 3).map(v => JSON.stringify(v).replaceAll('"', ""));
  send(verifyMethod, ...args);
  console.log("isVerified", call("isVerified(address)(bool)", signer.address));
}

// Kênh cục bộ giữa ba terminal. Chỉ holder nhận dữ liệu đã ký.
async function issuer() {
  if (existsSync(socket)) throw Error("Đã có phiên issuer. Mở make holder hoặc make verifier.");
  await startChain();
  const eddsa = await buildEddsa(), poseidon = await buildPoseidon();
  const str = x => poseidon.F.toObject(x).toString();
  const key = randomBytes(32);
  const [issuerAx, issuerAy] = eddsa.prv2pub(key).map(str);
  const tree = await newMemEmptyTrie();
  const verifier = deploy("contracts/Verifier.sol:Groth16Verifier");
  gate = deploy("contracts/IdentityGate.sol:IdentityGate", verifier, admin, issuerAx, issuerAy, str(tree.root));
  let request, nonce = 0, active = false;
  const snapshot = () => ({ names, student, revoked: active ? nonce - 1 : nonce });
  const publish = () => {
    for (const peer of peers.values()) sendTo(peer, snapshot());
  };
  server = net.createServer(peer => {
    peer.on("error", () => peer.destroy());
    const reader = createInterface({ input: peer });
    let who;
    reader.on("line", line => {
      if (!who) {
        if (!["holder", "verifier"].includes(line) || peers.has(line)) return peer.end();
        who = line;
        peers.set(who, peer);
        sendTo(peer, { gate, admin, rpc: mode === "sepolia" ? null : process.env.ETH_RPC_URL, ...snapshot() });
      } else if (who === "holder" && !active && /^0x[0-9a-f]{40} [0-9]+$/i.test(line)) {
        [student, request] = line.split(" ");
        publish();
        notify("Yêu cầu từ " + student + " • dùng cap để ký.");
      }
    });
    peer.on("close", () => {
      if (who) peers.delete(who);
      if (who === "holder") request = null;
    });
  });
  server.listen(socket);
  await once(server, "listening");
  chmodSync(socket, 0o600);
  console.log("Ví trường", signer.address, "• IdentityGate", gate, "• mở make holder và make verifier ở hai terminal khác.");
  return async (cmd, text) => {
    if (cmd === "cap") {
      if (!request || active) throw Error("Cần yêu cầu mới từ holder. Chỉ giữ một chứng nhận đang hiệu lực.");
      if (nonce >= 1023) throw Error("Đã hết số hiệu trong phiên.");
      const attrs = attributes(text);
      const path = await tree.find(++nonce);
      const sig = eddsa.signPoseidon(key, poseidon([request, nonce, ...attrs]));
      sendTo(peers.get("holder"), { credential: { issuerAx, issuerAy, revNonce: nonce, attrs,
        revRoot: str(tree.root), isOld0: Number(path.isOld0),
        oldKey: path.isOld0 ? "0" : str(path.notFoundKey),
        oldValue: path.isOld0 ? "0" : str(path.notFoundValue),
        siblings: Array.from({ length: 10 }, (_, i) => i < path.siblings.length ? str(path.siblings[i]) : "0"),
        sigR8x: str(sig.R8[0]), sigR8y: str(sig.R8[1]), sigS: sig.S.toString() } });
      request = null;
      active = true;
      console.log("Đã ký và chuyển chứng nhận #" + nonce);
      publish();
    } else if (cmd === "thuhoi" && !text) {
      if (!active) throw Error("Không có chứng nhận đang hiệu lực.");
      await tree.insert(nonce, 1);
      try { send("setRevocationRoot(uint256)", str(tree.root)); }
      catch (err) { await tree.delete(nonce); throw err; }
      active = false;
      publish();
    } else console.log(help.issuer);
  };
}

async function join() {
  const peer = net.connect(socket);
  await once(peer, "connect").catch(() => { throw Error("Mở make issuer và đợi đến dấu nhắc issuer › trước."); });
  peer.on("close", () => { console.log("Phiên đã đóng hoặc vai này đã được dùng."); exit(); });
  peer.on("error", () => exit(1));
  const reader = createInterface({ input: peer });
  peer.write(role + "\n");
  const [first] = await once(reader, "line");
  const session = JSON.parse(first);
  names.push(...session.names);
  student = session.student;
  gate = session.gate;
  process.env.ETH_RPC_URL = session.rpc || process.env.SEPOLIA_RPC_URL || "";
  if (session.rpc) {
    const accounts = JSON.parse(run("cast", "rpc", "eth_accounts"));
    signer = localWallet(accounts[role === "holder" ? 1 : 2]);
  } else {
    if (!process.env.ETH_RPC_URL || run("cast", "chain-id") !== "11155111") throw Error("Kiểm tra SEPOLIA_RPC_URL.");
    signer = wallet(role.toUpperCase());
  }
  if (role === "verifier" && signer.address.toLowerCase() !== session.admin.toLowerCase()) throw Error("Sai ví verifier.");
  console.log("IdentityGate", gate, "• ví", signer.address, "• thuộc tính", names.join(", "));
  const secret = role === "holder" ? BigInt("0x" + randomBytes(31).toString("hex")).toString() : null;
  let input, result;
  reader.on("line", line => {
    const msg = JSON.parse(line);
    if (msg.names) {
      names.splice(0, names.length, ...msg.names);
      student = msg.student;
      if (input && msg.revoked >= input.revNonce) { input = null; notify("Trường đã thu hồi chứng nhận."); }
      if (role === "verifier" && names.length) notify("Thuộc tính: " + names.join(", ") + " • dùng xem để đọc contract.");
    } else if (msg.credential && role === "holder") {
      input = { ...msg.credential, holderSecret: secret, challenge: BigInt(signer.address).toString() };
      result = null;
      notify("Đã nhận chứng nhận #" + input.revNonce);
    }
  });
  if (role === "verifier") return (cmd, text) => {
    if (cmd === "dieukien") policy(text);
    else console.log(help.verifier);
  };
  return async (cmd) => {
    if (cmd === "yeucau") {
      if (input) throw Error("Đang giữ chứng nhận.");
      const poseidon = await buildPoseidon();
      peer.write(signer.address + " " + poseidon.F.toObject(poseidon([secret])) + "\n");
      console.log("Đã gửi yêu cầu cho trường.");
    } else if (cmd === "prove") {
      if (!input) throw Error("Chưa có chứng nhận đang hiệu lực.");
      result = null;
      result = await prove(input);
    } else if (cmd === "proof" || cmd === "gui") {
      if (!result) throw Error("Chưa có proof.");
      if (cmd === "proof") console.log(JSON.stringify(result, null, 2));
      else await verify(result);
    } else console.log(help.holder);
  };
}
async function main() {
  const handle = role === "issuer" ? await issuer() : await join();
  console.log(help[role]);
  for (;;) {
    const [cmd, ...args] = (await ask("\n" + role + " › ")).split(/\s+/);
    if (cmd === "thoat") return;
    try {
      if (cmd === "xem") status(args[0]);
      else await handle(cmd, args.join(" "));
    } catch (err) {
      console.error(err.stderr?.trim() || err.stdout?.trim() || err.message);
    }
  }
}
main().then(() => exit()).catch(err => { console.error(err.message); exit(1); });

```
