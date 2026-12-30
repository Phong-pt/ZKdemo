# Tài liệu kỹ thuật: demo định danh bằng Zero-Knowledge Proof

Tài liệu mô tả mã trong repository, không giả định demo đã triển khai đầy đủ một hệ thống định danh chuẩn. Mục tiêu là giải thích bài toán, thuật toán, lý do thiết kế, từng thành phần và những giới hạn cần biết khi phát triển tiếp.

## 1. Bài toán

Một trường muốn cấp chứng nhận chứa các thuộc tính của sinh viên, ví dụ GPA = 350 và số tín chỉ = 120. Một bên xác minh muốn biết sinh viên có GPA ≥ 320 **và** tín chỉ ≥ 100 hay không. Sinh viên muốn chứng minh câu trả lời là đúng mà không gửi GPA, số tín chỉ, chữ ký trường hoặc bí mật cá nhân lên blockchain.

Bên xác minh còn cần biết chứng nhận do đúng trường ký và chưa bị thu hồi. Kết quả được ghi gắn với địa chỉ ví gửi giao dịch. Dự án xử lý bài toán này bằng chữ ký, cây thu hồi, mạch Circom, Groth16 và hai smart contract.

Ví dụ GPA = 350 là quy ước do người dùng tự chọn, chẳng hạn 3,50 nhân 100. Mạch không tự biết đơn vị hoặc ý nghĩa của GPA.

### Ba vai trò

| Vai trò | Công việc | Thông tin nắm giữ |
|---|---|---|
| Issuer – trường | Tạo khóa ký, cấp chứng nhận, quản lý cây và cập nhật gốc thu hồi | Khóa ký EdDSA; dữ liệu trường đã cấp; cây thu hồi |
| Holder – sinh viên | Tạo bí mật, nhận chứng nhận và tạo proof | Bí mật, thuộc tính, chữ ký, đường dẫn cây và proof |
| Verifier/policy admin – bên xác minh | Đặt điều kiện và đọc trạng thái xác minh | Điều kiện công khai, địa chỉ ví và kết quả |

Issuer ký credential bằng khóa EdDSA riêng. Ví Ethereum của issuer là một khóa khác, dùng triển khai và gửi giao dịch cập nhật root. Tương tự, địa chỉ ví holder không phải là `holderSecret`.

### Luồng tổng thể

```mermaid
sequenceDiagram
    participant I as Trường (issuer)
    participant H as Sinh viên (holder)
    participant V as Bên xác minh
    participant C as IdentityGate + Groth16Verifier
    H->>H: Sinh secret; holderId = Poseidon(secret)
    H->>I: Gửi holderId và địa chỉ ví
    I->>I: Ký Poseidon(holderId, nonce, attrs)
    I->>H: Credential, chữ ký và bằng chứng chưa thu hồi
    V->>C: setPolicy(index, op, value)
    H->>H: Tạo Groth16 proof bằng witness riêng tư
    H->>C: verify(A, B, C) bằng ví holder
    C->>C: Dựng public signals từ trạng thái và msg.sender
    C->>C: Kiểm tra pairing; ghi version đã xác minh
    V->>C: isVerified(holder)
    I->>C: setRevocationRoot(root mới) khi thu hồi
```

Chứng nhận và dữ liệu riêng tư trao đổi qua Unix socket cục bộ; root, policy, proof và giao dịch được xử lý trên blockchain. Chế độ Sepolia vẫn dùng socket trên cùng máy cho trao đổi ngoài chuỗi.

## 2. Mệnh đề toán học mà proof biểu diễn

Gọi `H` là Poseidon, `s` là `holderSecret`, `n` là `revNonce`, `a = (a0,...,a7)` là thuộc tính, `σ` là chữ ký trường, `pk = (issuerAx, issuerAy)`, `R` là root thu hồi, `ch` là challenge và `P` là tám điều kiện. Mạch kiểm tra sự tồn tại của witness sao cho:

```text
id    = H(s)
claim = H(id, n, a0, ..., a7)
VerifyEdDSA(pk, claim, σ) = true
NonMembershipSMT(R, n, đường_dẫn) = true
mỗi ai nằm trong [0, 2^32 - 1]
với mỗi điều kiện đang bật: ai tương ứng khác 0 và thỏa phép so sánh
```

`pk`, `R`, `ch` và `P` là công khai. Các giá trị `s`, `n`, `a`, `σ` và dữ liệu đường dẫn cây là riêng tư đối với verifier của proof. Trường đã biết dữ liệu mà chính trường cấp; ZK không che dữ liệu đó khỏi trường. Công khai địa chỉ ví và kết quả cũng không đảm bảo ẩn danh.

`challenge` được đưa vào ràng buộc `challengeSq = challenge * challenge`. Bản thân phép bình phương không chứng minh quyền sở hữu ví hay liên hệ challenge với secret; mục đích ở đây là đưa challenge vào mạch. `IdentityGate` tự lấy challenge từ `msg.sender`, còn quyền gửi giao dịch được blockchain kiểm tra. Vì vậy proof tạo cho một địa chỉ không dùng trực tiếp để gọi `verify` từ địa chỉ khác. Đây là địa chỉ cố định, **không phải** nonce ngẫu nhiên một lần: proof có thể được gửi lại bởi cùng địa chỉ khi các public input tương ứng vẫn giống nhau, kể cả nếu trạng thái từng thay đổi rồi quay lại như cũ. `version` không phải public input của proof.

## 3. Nền tảng ZK, Circom và R1CS

### Zero knowledge là gì?

Một hệ chứng minh zero knowledge cho phép prover thuyết phục verifier rằng có witness thỏa một mệnh đề mà không cần tiết lộ witness đó. Các thuộc tính thường xét:

- **Completeness:** witness hợp lệ, thuật toán và tham số đúng thì proof được chấp nhận.
- **Soundness:** không thể tạo proof hợp lệ cho mệnh đề sai, theo mô hình và giả định bảo mật của hệ.
- **Zero knowledge:** proof không tiết lộ witness ngoài những gì suy ra từ mệnh đề và thông tin công khai, theo giả định của hệ.

Điều này không đồng nghĩa không lộ thông tin: kết quả `isVerified = true` đã tiết lộ các điều kiện công khai được thỏa tại trạng thái tương ứng. Nếu liên tục thay ngưỡng và yêu cầu proof, bên xác minh có thể suy luận giá trị gần đúng. Địa chỉ, giao dịch, thời điểm và policy cũng công khai.

### Mạch Circom

Circom mô tả các quan hệ giữa `signal`. Compiler biến mạch thành R1CS – hệ ràng buộc có dạng tổng quát `(tổ hợp tuyến tính A) × (tổ hợp tuyến tính B) = (tổ hợp tuyến tính C)` trên trường hữu hạn. Witness là tập giá trị thỏa các ràng buộc, bao gồm input và các signal trung gian. Trong Circom, `<==` vừa gán biểu thức vừa tạo ràng buộc; `===` buộc hai biểu thức bằng nhau. Việc tính giá trị mà không ràng buộc đúng có thể làm mạch chứng minh điều yếu hơn dự định.

Các phép toán thực hiện modulo scalar field của BN254; quan hệ thứ tự số nguyên không tự nhiên tồn tại trên trường hữu hạn. Do đó mạch dùng `Num2Bits(32)` để giới hạn thuộc tính và ngưỡng trước khi dùng bộ so sánh 32 bit. Khoảng giá trị hợp lệ trong mạch là 0 đến 2³² − 1; giao diện chỉ cho nhập số dương và dùng 0 để biểu thị thiếu thuộc tính.

`identity.circom` khai báo `component main {public [...]}`. Input không nằm trong danh sách này là private; ở đây không có public output. Công khai hay riêng tư là thuộc tính của mạch, không do tên biến quyết định.

### Từ mã nguồn đến proof

1. `circom` biên dịch `identity.circom` thành R1CS và chương trình WASM tính witness.
2. Trusted setup Groth16 tạo proving key `.zkey` và verification key phù hợp với R1CS.
3. `snarkjs.groth16.fullProve` tính witness và tạo proof cùng public signals.
4. snarkjs xuất Solidity verifier chứa verification key.
5. Contract verifier dùng proof và public signals để kiểm tra quan hệ pairing.

R1CS/WASM, zkey và verifier phải tương ứng cùng phiên bản mạch và cùng setup. Thay mạch hoặc chạy setup mới cần phân phối lại artifact phù hợp và triển khai verifier tương ứng. Tham khảo [tài liệu Circom về tạo proof](https://docs.circom.io/getting-started/proving-circuits/).

## 4. Iden3 và phạm vi sử dụng trong demo

[Iden3](https://docs.iden3.io/getting-started/getting-started/) là hệ sinh thái/giao thức định danh dựa trên mật mã và ZK, với các thành phần như claim, identity state, cây Merkle thưa, Circom và thư viện mật mã. Theo [tài liệu identity state](https://docs.iden3.io/getting-started/identity/identity-state/), identity state của iden3 kết hợp root của ba cây: claims, revocations và roots; trạng thái này phục vụ xác minh và cập nhật định danh. Giao thức còn định nghĩa các cấu trúc và luồng khác, như DID, schema, state transition và GIST.

Demo **sử dụng các primitive và thư viện trong hệ sinh thái iden3**: Circom, circomlib, circomlibjs và snarkjs, gồm Poseidon, EdDSA Poseidon và SMT verifier. Demo tự thiết kế cấu trúc credential và logic ứng dụng: không có đầy đủ identity state ba cây, DID, GIST, schema credential chuẩn, state transition iden3 hay cơ chế tương tác chuẩn. Vì vậy không nên gọi credential của demo là credential iden3 tương thích đầy đủ. Xem thêm [đặc tả iden3](https://docs.iden3.io/protocol/spec/) và [các mạch chính](https://docs.iden3.io/protocol/main-circuits/).

## 5. Thuật toán và lý do lựa chọn

### 5.1. Poseidon: hash thân thiện với mạch

Ứng dụng tính `holderId = Poseidon(holderSecret)` và `claim = Poseidon(holderId, revNonce, attrs[0..7])`. Poseidon là hàm băm được thiết kế cho tính toán trên trường hữu hạn, phù hợp với mạch số học; trong nhiều thiết kế nó cần ít ràng buộc hơn các hàm băm hướng bit khi chứng minh trong ZK. Demo dùng cùng họ primitive ở phía JavaScript và Circom để kết quả khớp nhau.

Holder gửi `holderId` cho trường, không gửi secret. Trường ký claim chứa `holderId`, còn holder chứng minh biết secret tạo ra ID đó. Việc bảo mật phụ thuộc secret ngẫu nhiên đủ mạnh, khả năng chống tìm tiền ảnh của hash và cách giữ secret. Mã sinh secret bằng `randomBytes(31)`.

Poseidon không mã hóa dữ liệu và không biến dữ liệu đầu vào entropy thấp thành bí mật an toàn trước thử đoán. Ở demo, claim không được công bố như một đầu ra riêng; tuy nhiên thuộc tính vẫn có thể lộ qua những kênh khác.

### 5.2. EdDSA Poseidon trên Baby Jubjub

Issuer sinh khóa 32 byte bằng `randomBytes`, lấy khóa công khai `(Ax, Ay)` với `eddsa.prv2pub`, ký claim bằng `eddsa.signPoseidon`. Mạch dùng `EdDSAPoseidonVerifier` với chữ ký `(R8x, R8y, S)` và `enabled = 1` để bắt buộc chữ ký hợp lệ.

Lý do phù hợp: việc kiểm tra chữ ký nằm **bên trong** proof, vì vậy cần primitive thuận tiện cho trường số học của circuit. Baby Jubjub và Poseidon được hệ sinh thái circomlib hỗ trợ. Điều này giúp verifier tin chứng nhận do khóa công khai đã cấu hình ký mà không cần công khai chữ ký và các thuộc tính. Xem [khái niệm của iden3](https://docs.iden3.io/basics/key-concepts/).

Khóa công khai được cố định trong contract khi triển khai; tính tin cậy phụ thuộc việc người triển khai cấu hình đúng khóa của trường. Chữ ký chỉ chứng minh trường ký dữ liệu, không chứng minh dữ liệu ngoài đời là đúng. Khóa ký hiện chỉ tồn tại trong bộ nhớ tiến trình và không có cơ chế xoay khóa hoặc khôi phục.

### 5.3. Sparse Merkle Tree: chứng minh chưa bị thu hồi

Issuer giữ cây thưa ngoài chuỗi, chỉ chèn nonce của credential đã bị thu hồi: `tree.insert(nonce, 1)`. Contract lưu một giá trị tóm tắt `revRoot`. Holder cung cấp đường dẫn riêng tư để mạch xác minh nonce **không tồn tại** dưới root công khai.

Một đường dẫn Merkle dùng các hash anh em (`siblings`) để tính lại root theo đường đi. Với cây thưa được nén của circomlib, non-membership có thể dựa trên vị trí trống hoặc một lá khác tại nhánh liên quan: `isOld0`, `oldKey`, `oldValue` biểu diễn thông tin phụ cần thiết. Mạch ủy quyền chi tiết cho `SMTVerifier(10)`, với `enabled = 1`, `fnc = 1`, `key = revNonce` và `value = 0`. Xem [giải thích cây của iden3](https://docs.iden3.io/basics/key-concepts/).

Ưu điểm là blockchain chỉ cần root thay vì toàn bộ danh sách; proof ẩn nonce và đường dẫn. Root vẫn phải được tin là cập nhật trung thực bởi issuer. Một bằng chứng đường dẫn cũ thường không còn phù hợp khi root đổi; holder cần dữ liệu đường dẫn phù hợp root hiện tại. Demo chỉ cấp đường dẫn tại lúc cấp credential và không cung cấp dịch vụ cập nhật đường dẫn tổng quát.

Mạch cấu hình 10 mức; ứng dụng giới hạn nonce đến 1023. Không nên suy diễn giới hạn này thành cam kết dung lượng tổng quát của mọi SMT: cây nén, đường đi bit và giới hạn circuit có các điều kiện riêng. Mã chỉ mô phỏng một credential đang hoạt động tại một thời điểm.

### 5.4. Bộ chọn và so sánh

`QuinSelector(n)` tính `IsEqual(index, i)` cho từng vị trí, nhân với giá trị tương ứng rồi cộng. Ràng buộc `found === 1` đảm bảo index hợp lệ. Mạch không dùng truy cập mảng động thông thường vì index là signal chưa biết khi biên dịch; bộ chọn biểu diễn việc chọn bằng ràng buộc.

Mỗi `Condition` tính mọi kết quả rồi dùng selector chọn phép theo mã:

| `op` | Ý nghĩa | Kết quả |
|---:|---|---|
| 0 | Tắt | Luôn đúng |
| 1 | Bằng | `attr == value` |
| 2 | Khác | `attr != value` |
| 3 | Lớn hơn hoặc bằng | `attr >= value` |
| 4 | Nhỏ hơn hoặc bằng | `attr <= value` |

`isOp.out === 1` bắt điều kiện đã chọn đúng. Vì có tám component, tất cả điều kiện đang bật phải đồng thời đúng. Với điều kiện bật, `(1 - isOff) * isMissing === 0` ngăn dùng thuộc tính bằng 0. Các slot tắt vẫn cần index hợp lệ và value 32 bit; giao diện điền 0 cho chúng. Không hỗ trợ OR, `<`, `>`, số âm, số thực hoặc thuộc tính có giá trị 0 thật.

### 5.5. Groth16 trên BN254

Groth16 là một zk-SNARK: proof gọn gồm ba điểm A, B, C và xác minh qua phép ghép cặp elliptic curve. Dự án dùng `snarkjs` với `bn128`/BN254 và sinh verifier Solidity. Lựa chọn này phù hợp demo Ethereum vì verifier có thể sử dụng các precompile phép toán đường cong và pairing của EVM; đổi lại cần trusted setup và thay circuit cần setup riêng. Chi phí xác minh còn phụ thuộc số public input; không nên khẳng định miễn phí hoặc cố định. Xem [snarkjs](https://www.npmjs.com/package/snarkjs) và [tài liệu Circom](https://docs.circom.io/getting-started/proving-circuits/).

Về ý tưởng, verifier xây tổ hợp tuyến tính `vk_x = IC0 + Σ public[i] × IC[i+1]`, rồi kiểm tra phương trình pairing giữa proof và các phần của verification key. Các phép và dấu cụ thể theo mã Solidity được snarkjs sinh. `r` trong verifier là modulus của scalar field dùng cho public signal; `q` là modulus của base field dùng cho tọa độ đường cong. Hai số khác nhau.

### 5.6. Trusted setup của demo

`src/setup.sh` chạy Powers of Tau `new bn128 15`, một contribution ngẫu nhiên, chuẩn bị phase 2, sau đó `groth16 setup`, một contribution zkey và xuất Solidity verifier. Hai giai đoạn tạo tham số công khai; bảo mật phụ thuộc ceremony và ít nhất một đóng góp trung thực với bí mật liên quan được tiêu hủy, cùng các giả định của hệ. Script ghi rõ đây là setup một bên cho demo, không phải ceremony production được kiểm chứng. Các tham số 15 và 10 tầng là lựa chọn cấu hình, không phải khuyến nghị chung.

Script dùng cache theo thời điểm sửa file circuit và sự tồn tại artifact; nó không chứng minh tính toàn vẹn hoặc sự tương ứng của các artifact. Khi cần tái tạo đáng tin cậy, cần quản lý phiên bản, hash, xác minh ceremony và đối chiếu artifact một cách độc lập.

## 6. Phân tích từng file circuit

### `circuits/identity.circom`

`Identity(8, 8, 10)` kết hợp ba nhóm kiểm tra: `Credential`, `NotRevoked`, `Condition` lặp 8 lần, cộng với kiểm tra 32 bit và ràng buộc challenge. Các private input được nối vào cùng những component tương ứng. Đặc biệt cùng `revNonce` xuất hiện trong claim được ký và proof non-membership: không thể dùng chữ ký cho một nonce nhưng chứng minh non-membership cho nonce khác trong cùng witness.

Thứ tự 28 public signals, theo khai báo và cách contract dựng:

| Vị trí | Giá trị | Số lượng |
|---|---|---:|
| 0–1 | `issuerAx`, `issuerAy` | 2 |
| 2 | `revRoot` | 1 |
| 3 | `challenge` | 1 |
| 4–11 | `condIndex` | 8 |
| 12–19 | `condOp` | 8 |
| 20–27 | `condValue` | 8 |

Thứ tự là giao diện giữa circuit, zkey, verifier và contract; thay một phía mà không cập nhật các phía còn lại sẽ làm xác minh sai hoặc thất bại.

### `circuits/lib/credential.circom`

`Credential` hash secret để tạo holderId, hash holderId + nonce + 8 thuộc tính để tạo claim, rồi xác minh chữ ký EdDSA với public key công khai. Ràng buộc này kết nối người biết secret với credential được trường ký.

### `circuits/lib/revocation.circom`

`NotRevoked` truyền root, nonce và dữ liệu chứng minh vào `SMTVerifier`. `fnc = 1` chọn chế độ non-membership. Root không tự chứng minh ai đã cập nhật nó; contract phân quyền việc đó.

### `circuits/lib/query.circom`

`QuinSelector` ràng buộc index và thực hiện chọn; `Condition` kiểm tra ngưỡng, giá trị thiếu và phép so sánh. Tên thuộc tính như `gpa` không vào mạch: chỉ số mảng vào mạch. Ý nghĩa tên phụ thuộc schema ngoài chuỗi do tiến trình demo chia sẻ, không được ký riêng hoặc xác thực trên chain. Việc các bên bất đồng về vị trí và đơn vị có thể dẫn tới hiểu nhầm về mệnh đề được chứng minh.

## 7. Phân tích smart contract

### `contracts/IdentityGate.sol`

Đây là contract ứng dụng: lưu cấu hình tin cậy, policy, root và trạng thái xác minh. Nó không tự tính Poseidon, xác minh EdDSA hay đi cây Merkle; các việc đó nằm trong mạch và được chứng minh bằng Groth16.

| Trạng thái | Vai trò |
|---|---|
| `verifier` | Địa chỉ contract `Groth16Verifier`, immutable |
| `issuer` | `msg.sender` khi triển khai, có quyền cập nhật root |
| `policyAdmin` | Địa chỉ đặt policy; constructor yêu cầu khác 0 và khác issuer |
| `issuerAx`, `issuerAy` | Khóa công khai ký credential, immutable |
| `revRoot` | Root hiện tại, công khai |
| `condIndex`, `condOp`, `condValue` | Ba mảng policy dài 8, đọc qua `getPolicy` |
| `hasPolicy` | Chặn xác minh trước khi đặt policy |
| `version` | Ban đầu 1; tăng khi đặt policy hoặc root |
| `verifiedVersion` | Version gần nhất mà địa chỉ xác minh thành công |

**Constructor:** nhận verifier, policy admin, public key và root ban đầu. Contract không kiểm tra tính đúng đắn nghiệp vụ của khóa, root hay địa chỉ verifier; người triển khai chịu trách nhiệm cấu hình. Các giá trị immutable không hỗ trợ xoay khóa hoặc thay verifier sau triển khai.

**`setPolicy(index, op, value)`:** chỉ `policyAdmin`; ghi đè toàn bộ ba mảng, đặt `hasPolicy = true`, tăng version. Contract không kiểm tra index, opcode hay khoảng 32 bit; giao diện CLI có kiểm tra đầu vào, còn circuit sẽ không chấp nhận những điều kiện không thỏa ràng buộc. Một policy sai có thể khiến không ai tạo được proof hợp lệ. Policy tất cả op bằng 0 có thể được gửi trực tiếp và không bắt điều kiện thuộc tính nào.

**`setRevocationRoot(root)`:** chỉ `issuer`; thay root và tăng version, kể cả khi root không đổi. Contract không kiểm tra root thực sự được tạo từ cây thu hồi hoặc chỉ thêm nonce. Issuer có quyền đưa root tùy ý; đây là giả định tin cậy cốt lõi.

**`getPolicy()`:** trả về ba mảng để holder tạo proof và các bên đọc điều kiện.

**`verify(a, b, c)`:** yêu cầu đã có policy; tự dựng 28 public signals từ key, root, `uint160(msg.sender)` và policy hiện tại. Sau đó gọi `verifier.verifyProof`; nếu hợp lệ thì ghi `verifiedVersion[msg.sender] = version`. Người gọi không được tự chọn root, policy hoặc challenge tại thời điểm contract kiểm tra. Giao dịch revert nếu proof sai. Có thể gọi nhiều lần.

**`isVerified(user)`:** trả về `verifiedVersion[user] == version`. Do version khởi đầu bằng 1 còn mapping mặc định 0, một địa chỉ chưa xác minh trả về false. Mỗi thay đổi policy/root tăng version và làm kết quả cũ mất hiệu lực, không cần duyệt mapping. Đây là trạng thái xác minh tại version hiện tại, không phải một cam kết về sự thật vĩnh viễn hay thời hạn cụ thể.

Không có event ứng dụng cho việc cập nhật policy/root hoặc xác minh; không có thời hạn credential, quản trị nâng cấp, khôi phục key hay nullifier. Nếu tích hợp contract khác, cần quyết định cách xử lý version, thay đổi trạng thái và tính liên kết ví.

### `contracts/Verifier.sol`

Đây là mã do `snarkjs zkey export solidityverifier` sinh, không phải logic nghiệp vụ viết tay. Nó nhúng verification key: `alpha`, `beta`, `gamma`, `delta` và các điểm `IC0...IC28`, cùng modulus `r` và `q`. Hàm `verifyProof` nhận `A`, `B`, `C` và 28 public signals; kiểm tra public signal nằm trong scalar field, dựng tổ hợp điểm và gọi các precompile để kiểm tra pairing. Giá trị key cụ thể phụ thuộc setup; không nên sửa thủ công. Gọi verifier trực tiếp chỉ trả kết quả mật mã với input do người gọi cung cấp, còn các quy tắc tin cậy và trạng thái thuộc `IdentityGate`.

## 8. Luồng thực thi trong `src/demo.js`

### Khởi động

`make issuer` chạy setup nếu cần, sau đó tạo Anvil cục bộ với ba tài khoản, tạo khóa EdDSA và cây rỗng, triển khai `Groth16Verifier` rồi `IdentityGate`. Server mở `build/issuer.sock` và đặt quyền file 0600. `make holder` và `make verifier` kết nối socket và nhận địa chỉ contract, thông tin phiên và schema. Trong Sepolia, các vai dùng ví Foundry được mã hóa; issuer xác nhận tương tác triển khai trong CLI.

### Cấp chứng nhận

1. Holder tạo secret 31 byte, tính Poseidon(secret), gửi hash và địa chỉ ví qua socket bằng `yeucau`.
2. Issuer nhập `cap gpa=350, credits=120`. `attributes()` lưu tên theo thứ tự xuất hiện và chuyển thành mảng tám số, slot thiếu bằng 0.
3. Tăng nonce, tìm non-membership path ở root hiện tại và ký hash của holderId, nonce và attrs.
4. Gửi cho holder key công khai, nonce, attrs, chữ ký, root và dữ liệu cây. Holder kết hợp secret và địa chỉ ví để dựng input riêng.

Secret không được trường nhận trong luồng này; trường vẫn biết giá trị thuộc tính và holderId. Chứng nhận chỉ lưu trong bộ nhớ tiến trình; thoát phiên thì mất.

### Đặt điều kiện và tạo proof

Verifier nhập `dieukien gpa >= 320, credits >= 100`. CLI đổi tên thành index, mã hóa op và gửi ba mảng 8 phần tử. Các slot còn lại bằng 0. Holder `prove` kiểm tra root đang lưu có khớp root contract, đọc policy, rồi gọi `groth16.fullProve(input, wasm, zkey)`. `proof` in proof và public signals; `gui` chuyển proof sang calldata rồi gọi `IdentityGate.verify` từ ví holder. Contract tự dựng lại public signals, không tin public signals do client gửi.

Nếu policy đổi sau khi tạo proof, contract xác minh bằng policy mới và proof thường thất bại; nếu policy hoặc root trở lại đúng giá trị cũ, proof cũ có thể lại hợp lệ vì version không nằm trong mạch. Sau khi verify thành công, `isVerified` đúng cho version hiện tại.

### Thu hồi

Issuer chạy `thuhoi`: thêm nonce vào cây, cập nhật root trên contract rồi thông báo qua socket. Nếu giao dịch cập nhật thất bại, code cố xóa nonce vừa thêm khỏi cây trong bộ nhớ. Version tăng làm trạng thái xác minh cũ mất hiệu lực. Holder xóa input credential khi nhận thông báo thu hồi và có thể gửi yêu cầu cấp mới. Proof cũ không hợp lệ với root mới, trừ trường hợp root và các public input lại trùng trạng thái cũ.

## 9. Ví dụ cụ thể

Giả sử schema ngoài chuỗi là `[gpa, credits, ...]`, credential có attrs `[350, 120, 0, 0, 0, 0, 0, 0]`. Policy được mã hóa:

```text
condIndex = [0,   1,   0, 0, 0, 0, 0, 0]
condOp    = [3,   3,   0, 0, 0, 0, 0, 0]
condValue = [320, 100, 0, 0, 0, 0, 0, 0]
```

Hai điều kiện bật lần lượt chọn 350 ≥ 320 và 120 ≥ 100; sáu điều kiện còn lại tắt. Mạch đồng thời kiểm tra chữ ký, quyền biết secret và non-membership của nonce. Nếu đổi ngưỡng GPA thành 360, holder không thể tạo witness thỏa policy này với chính credential đó. Bên xác minh thấy policy và trạng thái thành công, không nhận trực tiếp các con số 350 và 120 trong proof.

## 10. Các giới hạn và giả định an toàn

1. **Demo, chưa phải production:** trusted setup một bên, không audit, không có quản lý khóa và vòng đời production.
2. **Issuer được tin cậy:** có thể ký dữ liệu sai, công bố root tùy ý hoặc không thu hồi. Contract không chứng minh tính trung thực của issuer.
3. **Chia sẻ credential:** người có đủ secret, chữ ký và dữ liệu credential có thể tạo proof cho địa chỉ ví tùy chọn. Gắn `msg.sender` ngăn người quan sát lấy nguyên proof để gửi từ ví khác; không ngăn chủ sở hữu cố ý chia sẻ witness hay tạo proof cho ví khác.
4. **Replay:** challenge là địa chỉ cố định, không có nonce một lần, chain ID, địa chỉ contract hay version trong mạch. Các deployment có cùng verification key và cùng public inputs có thể chấp nhận cùng proof từ cùng địa chỉ; thêm ngữ cảnh và nonce khi ứng dụng cần chống replay chặt hơn.
5. **Schema ngoài chuỗi:** tên, thứ tự, đơn vị và phiên bản schema không được ký như metadata riêng. Cần schema định danh rõ và ràng buộc vào credential/policy nếu cần liên thông.
6. **Quyền riêng tư có giới hạn:** policy, địa chỉ ví, giao dịch, root và kết quả công khai; xác minh nhiều ngưỡng có thể suy ra dữ liệu. Socket và máy cục bộ cũng là vùng tin cậy.
7. **Thu hồi và dữ liệu:** cây chỉ trong bộ nhớ issuer; không có lưu trữ bền vững, đồng bộ, khôi phục, hoặc endpoint cập nhật Merkle path cho nhiều holder. Chế độ hiện tại chỉ một holder và một credential hoạt động.
8. **Giá trị và policy:** tối đa 8 thuộc tính và 8 điều kiện; giá trị bằng 0 biểu thị thiếu; giá trị 32 bit; contract không kiểm tra hợp lệ policy khi ghi. Không có ngày hết hạn hoặc tính mới dựa theo thời gian.
9. **Vòng đời artifact:** verifier, zkey và WASM phải khớp. Setup mới làm thay đổi verification key; cần quy trình build có thể kiểm chứng và quản lý deployment tương ứng.
10. **Không phải hệ thống iden3 đầy đủ:** cấu trúc credential, trạng thái và giao thức trao đổi là thiết kế riêng của demo; không mặc nhiên tương thích các sản phẩm iden3.

Các hướng phát triển gồm schema có phiên bản và domain separation, quản lý khóa issuer, lưu trữ cây và dịch vụ cập nhật path, kiểm tra policy on-chain, event, giới hạn replay bằng challenge theo phiên và ngữ cảnh, ceremony tin cậy, kiểm thử mạch và audit độc lập. Mỗi thay đổi cần thiết kế mạch, contract và quy trình vận hành đồng bộ.

## 11. Bản đồ mã và tài liệu tham khảo

| Đường dẫn | Vai trò |
|---|---|
| `circuits/identity.circom` | Mạch tổng hợp, khai báo public input |
| `circuits/lib/credential.circom` | Holder ID, claim và chữ ký |
| `circuits/lib/revocation.circom` | Non-membership cây thu hồi |
| `circuits/lib/query.circom` | Bộ chọn và so sánh |
| `contracts/IdentityGate.sol` | Policy, root, phân quyền, trạng thái |
| `contracts/Verifier.sol` | Verifier Groth16 được sinh |
| `src/demo.js` | CLI, ba vai, cấp credential và tạo proof |
| `src/setup.sh` | Biên dịch, trusted setup và xuất verifier |
| `README.md` | Hướng dẫn chạy demo |

Tài liệu nền: [Circom: proving circuits](https://docs.circom.io/getting-started/proving-circuits/), [iden3 key concepts](https://docs.iden3.io/basics/key-concepts/), [iden3 identity state](https://docs.iden3.io/getting-started/identity/identity-state/), [iden3 protocol specification](https://docs.iden3.io/protocol/spec/), [iden3 main circuits](https://docs.iden3.io/protocol/main-circuits/) và [snarkjs](https://www.npmjs.com/package/snarkjs).
