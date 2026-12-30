# LÝ THUYẾT ĐỊNH DANH ZERO-KNOWLEDGE
## Từ chữ ký số, Merkle tree, Circom đến Groth16 và iden3

Tài liệu giải thích các nguyên lý được sử dụng trong dự án zk-identity-demo, vì sao chúng được kết hợp và ý nghĩa của từng giả định. Đây là tài liệu lý thuyết có liên hệ với mã nguồn hiện tại; không phải đặc tả đầy đủ của giao thức iden3.

# 1. Bài toán: chứng minh một điều kiện mà không tiết lộ dữ liệu

Giả sử một trường xác nhận một sinh viên có GPA 3,50 và 120 tín chỉ. Nhà tuyển dụng chỉ cần biết GPA có ít nhất 3,20 và số tín chỉ có ít nhất 100 hay không. Cách thông thường là gửi toàn bộ bảng điểm; người nhận có thể tự kiểm tra nhưng biết nhiều hơn điều họ cần. Một hệ thống định danh zero-knowledge hướng tới việc gửi một bằng chứng cho mệnh đề hẹp hơn: “Tôi biết một chứng nhận do trường được tin cậy ký, chứng nhận chưa bị thu hồi, và các thuộc tính thỏa điều kiện.”

Có ba vai trò: issuer cấp và ký chứng nhận; holder giữ chứng nhận và tạo proof; verifier đặt điều kiện và kiểm tra proof. Trong dự án, issuer là trường, holder là sinh viên, verifier là bên đặt policy; smart contract xác minh proof và lưu kết quả theo địa chỉ ví.

Bốn câu hỏi phải được trả lời đồng thời. Chứng nhận có đúng do trường ký? Người tạo proof có biết bí mật gắn với chứng nhận? Chứng nhận còn hiệu lực theo danh sách thu hồi? Thuộc tính bên trong thỏa yêu cầu? Chỉ trả lời một câu là chưa đủ: chẳng hạn, bằng chứng GPA lớn không có ý nghĩa nếu không chứng minh trường đã ký GPA đó.

# 2. Zero-knowledge proof là gì?

Trong một hệ chứng minh, prover có witness bí mật w, verifier biết dữ liệu công khai x. Hai bên thống nhất một quan hệ R(x, w). Prover tạo proof π cho mệnh đề: “Tồn tại w sao cho R(x, w) đúng.” Verifier chạy thuật toán kiểm tra trên x và π. Verifier không cần nhận trực tiếp w.

Ba tính chất khái niệm thường được yêu cầu:

• Completeness: nếu mệnh đề đúng và các bên chạy đúng thuật toán, proof hợp lệ được chấp nhận.
• Soundness: một prover không thể khiến verifier chấp nhận mệnh đề sai, trừ xác suất rất nhỏ theo mô hình và các giả định bảo mật.
• Zero knowledge: proof không tiết lộ thông tin về witness ngoài những điều suy ra từ mệnh đề và dữ liệu công khai, theo định nghĩa và giả định của hệ.

Ví dụ đơn giản: công khai ngưỡng 320; witness là giá trị GPA. Mệnh đề chỉ nói GPA ≥ 320. Nếu proof hợp lệ, người xác minh biết điều kiện thỏa nhưng không nhận GPA chính xác từ proof. Tuy nhiên nếu liên tục hỏi các ngưỡng khác nhau, người xác minh có thể thu hẹp khoảng GPA. Zero knowledge không xóa bỏ thông tin được tiết lộ bởi chính câu trả lời.

Một ZK proof chỉ chứng minh đúng điều circuit biểu diễn. Nếu circuit quên kiểm tra chữ ký hoặc quên ràng buộc hai nonce bằng nhau, proof vẫn có thể hợp lệ nhưng ý nghĩa thực tế yếu hơn yêu cầu. Thiết kế quan hệ R là phần cốt lõi của hệ thống.

# 3. Mệnh đề chính xác của dự án

Gọi H là Poseidon; s là bí mật holder; n là nonce thu hồi; a là tám thuộc tính; σ là chữ ký; PK là khóa công khai issuer; root là gốc cây thu hồi; P là policy. Quan hệ mà circuit cần thỏa có thể mô tả như sau:

```text
id = H(s)
claim = H(id, n, a[0], ..., a[7])
chữ ký σ hợp lệ trên claim theo khóa PK
n không xuất hiện trong cây được cam kết bởi root
mỗi thuộc tính a[i] nằm trong [0, 2³² - 1]
mọi điều kiện đang bật trong P đều đúng với a
```

Dữ liệu công khai gồm PK, root, challenge là địa chỉ ví và policy. Witness riêng gồm s, n, thuộc tính, chữ ký và dữ liệu đường dẫn cây. Không công khai witness trong proof không có nghĩa issuer không biết thuộc tính: chính issuer nhập và ký chúng. Địa chỉ ví, policy, thời điểm giao dịch và kết quả vẫn có thể quan sát trên chain.

Điểm quan trọng là cùng n được dùng trong claim đã ký và trong chứng minh non-membership. Nếu hai phần dùng hai nonce độc lập, một người có thể trình chữ ký của credential bị thu hồi nhưng dùng nonce khác chưa bị thu hồi để vượt qua phần kiểm tra cây.

# 4. Trường hữu hạn, circuit và R1CS

## 4.1. Tại sao chuyển chương trình thành circuit?

Máy tính thông thường thực hiện các câu lệnh theo thời gian. Hệ chứng minh cần một mô tả toán học có thể kiểm tra được về toàn bộ tính toán. Circuit số học biểu diễn tính toán bằng các biến và ràng buộc cộng, nhân, bằng nhau. Một witness hợp lệ gán giá trị cho các biến sao cho mọi ràng buộc cùng đúng.

Ví dụ, muốn chứng minh biết a và b sao cho a × b = c, có thể đặt c công khai, a và b riêng tư và tạo ràng buộc a × b = c. Nếu c = 12 và witness là 3, 4 thì ràng buộc thỏa. Trong một hệ thực tế, proof được tạo từ cả hệ ràng buộc và witness; không chỉ đơn thuần gửi kết quả phép nhân.

## 4.2. Trường hữu hạn

Các số trong circuit thuộc một trường hữu hạn Fp: phép cộng và nhân được tính modulo một số nguyên tố p. Chẳng hạn, trong ví dụ tưởng tượng modulo 7, 6 + 3 = 2. Vì vậy khái niệm “lớn hơn” không tự có cùng ý nghĩa với thứ tự số nguyên thông thường. Nếu không giới hạn miền giá trị, việc so sánh có thể không biểu diễn đúng điều nhà thiết kế muốn.

Dự án dùng Num2Bits(32) để yêu cầu thuộc tính và ngưỡng biểu diễn được bằng 32 bit. Sau đó các comparator được áp dụng trên miền số nguyên không âm 32 bit. Giao diện demo còn dùng 0 để biểu thị thuộc tính thiếu, vì thế không thể biểu diễn giá trị 0 thật như thuộc tính có mặt.

## 4.3. R1CS

Rank-1 Constraint System biểu diễn mỗi ràng buộc dưới dạng A(z) × B(z) = C(z), trong đó A, B, C là tổ hợp tuyến tính của vector biến z. Vector này bao gồm một hằng số, các public input và các giá trị witness. Toàn bộ circuit đúng khi mọi phương trình cùng đúng.

Ví dụ x × y = z là một ràng buộc; còn một hàm hash, một chữ ký hay một bộ so sánh cần nhiều ràng buộc liên kết với nhau. Số lượng ràng buộc ảnh hưởng chi phí xây witness và tạo proof. Chọn primitive thân thiện với số học circuit vì thế là một quyết định thiết kế quan trọng.

# 5. Circom và cách hiểu về ràng buộc

Circom là ngôn ngữ mô tả circuit. Template giống một khối xây dựng có input, output và các ràng buộc. Một circuit có thể lắp nhiều template: kiểm tra credential, kiểm tra cây và so sánh thuộc tính. Trong dự án, Identity là mạch tổng hợp gồm Credential, NotRevoked và tám Condition.

Signal là biến của circuit. Public input được khai báo tại main; các input còn lại ở đây là private. Trong Circom, phép `<==` vừa gán giá trị tính toán vừa tạo ràng buộc; `===` yêu cầu hai biểu thức bằng nhau. Điều quan trọng không phải chỉ là chương trình tính được một giá trị, mà hệ ràng buộc phải buộc mọi witness được chấp nhận tuân theo quan hệ cần chứng minh.

Mạch dùng bộ chọn để chọn một thuộc tính theo index là signal. Về mặt toán học, tạo các cờ e_i bằng 1 khi index = i và bằng 0 khi khác; yêu cầu tổng e_i = 1; kết quả là tổng e_i × a_i. Vì chỉ một cờ bằng 1, kết quả là đúng thuộc tính được chọn. Cách này chuyển lựa chọn động thành quan hệ số học tĩnh.

# 6. Hàm băm và Poseidon

Hàm băm ánh xạ dữ liệu đầu vào sang một giá trị kích thước cố định. Với hàm băm an toàn, ta kỳ vọng khó tìm hai đầu vào khác nhau có cùng hash, khó tìm đầu vào từ hash, và khó thay đổi đầu vào mà vẫn giữ hash. Đây là các tính chất khác nhau; bảo mật cụ thể còn phụ thuộc cách sử dụng và giả định của primitive.

Trong dự án, holder tính holderId = Poseidon(secret). Trường nhận holderId nhưng không nhận secret. Sau đó trường ký hash của holderId, nonce và tám thuộc tính. Circuit tính lại hash từ witness và xác minh chữ ký. Nếu hash và chữ ký an toàn, việc thay đổi thuộc tính hoặc nonce sẽ làm claim khác và chữ ký không còn hợp lệ.

Poseidon được thiết kế phù hợp với tính toán trên trường hữu hạn và thường thuận tiện hơn các hash hướng bit khi biểu diễn trong circuit. Điều này giúp giảm chi phí proof trong nhiều bối cảnh. Poseidon không phải mã hóa: hash không cho phép giải mã dữ liệu, nhưng đầu vào dễ đoán vẫn có thể bị thử từng khả năng. Secret phải đủ ngẫu nhiên; chương trình sinh 31 byte ngẫu nhiên.

# 7. Chữ ký số và EdDSA Poseidon

Chữ ký số gồm khóa riêng để ký và khóa công khai để kiểm tra. Tính xác thực dựa vào giả định người không có khóa riêng khó tạo chữ ký hợp lệ trên thông điệp mới. Khóa công khai không chứng minh ngoài đời nó thuộc về ai: hệ thống phải có cách tin cậy để gắn khóa với danh tính issuer.

Ở đây, trường ký claim bằng EdDSA Poseidon; mạch kiểm tra chữ ký với issuerAx, issuerAy công khai và chữ ký riêng tư. Việc kiểm tra bên trong circuit cho phép proof khẳng định rằng chữ ký tồn tại và hợp lệ mà không cần đưa chữ ký hoặc claim ra như public output.

EdDSA của circomlib sử dụng Baby Jubjub và Poseidon, phù hợp hệ sinh thái circuit này. Đây là khóa ký credential; nó khác khóa Ethereum của trường dùng gửi giao dịch. Contract lưu khóa công khai EdDSA từ khi triển khai và tin khóa đó đại diện trường. Chữ ký chứng minh nguồn gốc dữ liệu đã ký, không tự chứng minh GPA ngoài đời là chính xác.

# 8. Merkle tree và chứng minh không bị thu hồi

Một Merkle tree kết hợp các hash con thành hash cha, lặp lại tới một root. Root đóng vai trò cam kết ngắn gọn với nội dung và cấu trúc cây: thay một lá thông thường làm root thay đổi. Để kiểm tra một lá, verifier chỉ cần các hash anh em trên đường đi cùng quy tắc ghép hash; không cần toàn bộ cây.

Sparse Merkle tree tổ chức vị trí theo key và biểu diễn không gian key rất lớn một cách thưa. Với thiết kế phù hợp, có thể chứng minh non-membership: một key không được chứa trong cây tại root đã cho. Thông tin phụ có thể chỉ ra vị trí trống hoặc một lá khác; chi tiết phụ thuộc cách triển khai và nén cây.

Dự án lưu nonce của các credential đã bị thu hồi trong cây do issuer quản lý. Root nằm trên contract. Holder cung cấp nonce và bằng chứng non-membership làm witness; circuit kiểm tra chúng phù hợp root công khai. Như vậy verifier không cần biết nonce để kiểm tra proof.

Root chỉ có ý nghĩa khi tin issuer cập nhật cây đúng. Contract cho issuer đặt root bất kỳ; nó không xác minh rằng root mới chỉ thêm nonce hợp lệ. Khi root thay đổi, đường dẫn cũ có thể không còn dùng được, do đó hệ nhiều người cần cơ chế phân phối đường dẫn mới. Demo không có dịch vụ cập nhật đường dẫn tổng quát.

# 9. Thuộc tính, policy và so sánh

Credential của demo chứa tám vị trí số nguyên. Policy có tối đa tám điều kiện, mỗi điều kiện gồm index, phép so sánh và ngưỡng. Các phép gồm bằng, khác, lớn hơn hoặc bằng, nhỏ hơn hoặc bằng; op 0 là tắt. Mọi điều kiện bật đều phải đúng, tức là quan hệ AND.

Ví dụ `[350, 120, ...]` kết hợp điều kiện index 0 ≥ 320 và index 1 ≥ 100 sẽ thỏa. Nhưng index 0 chỉ có nghĩa là GPA nếu các bên cùng hiểu schema đó. Tên `gpa`, đơn vị GPA nhân 100 và cách diễn giải không được circuit tự xác thực; ứng dụng chia sẻ tên ngoài chuỗi. Một hệ thực tế cần xác định schema, phiên bản, đơn vị và cách gắn chúng vào dữ liệu đã ký hoặc policy.

Các điều kiện công khai có thể tự tiết lộ thông tin. Nếu verifier được phép thay ngưỡng liên tiếp và yêu cầu holder chứng minh mỗi lần, kết quả đúng/sai có thể dần tiết lộ giá trị. Giải pháp không nằm riêng trong ZK: còn cần chính sách truy cập, giới hạn yêu cầu và thiết kế nghiệp vụ phù hợp.

# 10. zk-SNARK và Groth16

SNARK là hệ chứng minh ngắn gọn, không tương tác sau khi đã có tham số phù hợp; zk-SNARK bổ sung tính zero knowledge. “Không tương tác” không có nghĩa toàn bộ hệ thống không bao giờ trao đổi dữ liệu: nó nói về hình thức proof sau khi các tham số và input đã được xác định.

Groth16 tạo proof gồm ba điểm nhóm thường ký hiệu A, B, C. Verification key cùng public input xác định một tổ hợp điểm; verifier kiểm tra quan hệ pairing giữa proof và verification key. Nếu kiểm tra thành công, verifier có bằng chứng mật mã rằng tồn tại witness thỏa circuit đối với public input đó, theo mô hình và giả định bảo mật của Groth16.

Trong demo, snarkjs tạo proof và verifier Solidity trên BN254, còn Ethereum cung cấp precompile cho những phép toán cần thiết. Điều này thuận lợi cho xác minh on-chain với proof ngắn. Đổi lại, Groth16 cần trusted setup và verification key phụ thuộc circuit. Chi phí xác minh không chỉ phụ thuộc kích thước proof: số public input cũng ảnh hưởng công việc của verifier.

# 11. Trusted setup: tại sao cần và tin vào điều gì?

Groth16 dùng các tham số công khai được tạo qua setup. Thông thường có phase 1 Powers of Tau cho một giới hạn kích thước, sau đó phase 2 chuyên biệt cho circuit. Từ đó sinh proving key cho prover và verification key cho verifier. Hai khóa phải cùng hệ setup và circuit: lấy proving key của phiên này đi với verifier của phiên khác không đảm bảo proof hợp lệ.

Trong mô hình ceremony nhiều bên, nhiều người đóng góp ngẫu nhiên để giảm yêu cầu tin vào một người. Các giả định chính xác phụ thuộc giao thức ceremony; ý tưởng phổ biến là nếu ít nhất một đóng góp trung thực được thực hiện đúng và bí mật liên quan bị tiêu hủy, thì không cần tin tất cả người tham gia. Việc xác minh transcript và quy trình tổ chức cũng quan trọng.

Script của dự án chỉ mô phỏng một contribution cho mỗi giai đoạn, tạo bằng máy cục bộ. Nó phù hợp học tập, không phải bằng chứng rằng setup đáng tin cho production. Bên nắm thông tin bí mật của một setup không an toàn có thể phá tính soundness trong những mô hình liên quan; do đó phải xem trusted setup là một phần của mô hình tin cậy, không phải chỉ là bước build thông thường.

# 12. Từ proof đến smart contract

IdentityGate lưu khóa công khai issuer, root thu hồi, policy, địa chỉ verifier và version. Khi holder gọi verify, contract tự dựng 28 public signals theo thứ tự circuit: hai tọa độ khóa, root, địa chỉ người gửi và ba mảng policy tám phần tử. Nó chuyển proof và các signal này cho Groth16Verifier. Nếu kiểm tra thành công, contract ghi version hiện tại cho địa chỉ gửi.

Cách dựng public input trong contract có ý nghĩa: holder không thể yêu cầu contract xác minh proof bằng một root cũ hoặc policy tự chọn trong khi contract đang lưu giá trị khác. Địa chỉ được lấy từ msg.sender nên người quan sát không thể lấy nguyên proof gửi từ địa chỉ khác và được ghi nhận cho địa chỉ của mình.

Tuy nhiên challenge chỉ là địa chỉ cố định. Version, chain ID và địa chỉ contract không được ràng buộc trong circuit. Vì vậy proof có thể được gửi lại bởi cùng địa chỉ nếu public input tương ứng lại giống nhau; các deployment dùng cùng key và public input cũng cần được cân nhắc. Cơ chế này không ngăn holder chủ động chia sẻ toàn bộ witness hoặc tạo proof cho địa chỉ khác.

Mỗi lần policy hoặc root thay đổi, version tăng. isVerified chỉ trả true khi version xác minh của địa chỉ bằng version hiện tại. Điều này vô hiệu hóa trạng thái cũ mà không duyệt toàn bộ người dùng. Version không được đưa vào proof: nếu các public input quay lại giá trị cũ thì proof cũ có thể lại phù hợp.

# 13. Iden3: lý thuyết và phạm vi demo

Iden3 là một hệ sinh thái và giao thức định danh kết hợp mật mã, các claim, sparse Merkle tree và zero-knowledge proof. Theo tài liệu iden3, identity state được xây từ ba cây: claims tree, revocations tree và roots tree. Giao thức còn mô tả danh tính, trạng thái, chuyển trạng thái, GIST và các mạch kiểm tra claim hoặc quyền sở hữu. Những thành phần này giúp xác minh mệnh đề gắn với trạng thái định danh.

Dự án này dùng Circom, circomlib, circomlibjs và snarkjs cùng các primitive được dùng trong hệ sinh thái iden3. Nó tự thiết kế claim dưới dạng hash của holderId, nonce và attrs; tự quản lý một cây thu hồi và contract riêng. Không có đầy đủ DID, identity state ba cây, GIST, schema credential chuẩn hay state transition của iden3. Vì vậy đây là demo lấy ý tưởng và primitive từ hệ sinh thái, không mặc nhiên tương thích giao thức iden3 đầy đủ.

# 14. Mô hình tin cậy và giới hạn

• Tin issuer cấp thông tin đúng và bảo vệ khóa ký; chữ ký không kiểm tra sự thật ngoài đời.
• Tin issuer quản lý root đúng; contract không kiểm tra tính hợp lệ của quá trình cập nhật root.
• Tin circuit thực sự ràng buộc đúng mệnh đề; code cần kiểm thử và kiểm toán độc lập.
• Tin setup, thư viện và artifact tương ứng; script hiện tại chỉ dành cho demo.
• Bảo vệ bí mật holder; nếu holder chia sẻ witness thì người khác có thể tạo proof.
• Dữ liệu công khai và kết quả truy vấn có thể tiết lộ thông tin, dù proof không công bố witness.
• Dự án không lưu bền vững cây, chứng nhận hoặc khóa; chưa có hết hạn, xoay khóa, schema chuẩn hay cơ chế cập nhật path cho nhiều holder.

# 15. Thư viện và công cụ của dự án

## 15.1. Ba gói mật mã trong src/setup.sh

Mỗi gói giải quyết một phần khác nhau của bài toán. Khi trường ký điểm, JavaScript tính ra các giá trị cụ thể. Khi sinh viên chứng minh, mạch quy định các quan hệ giữa những giá trị đó. Hệ chứng minh chuyển các quan hệ đã biên dịch và witness thành proof.

| Gói và phiên bản | Tác dụng trong dự án |
| --- | --- |
| circomlib 2.0.5 | Cung cấp các mẫu mạch Circom. Trình biên dịch đưa ràng buộc của chúng vào hệ R1CS của Identity. |
| circomlibjs 0.1.7 | buildPoseidon tạo hàm băm. buildEddsa hỗ trợ sinh khóa công khai và ký. newMemEmptyTrie tạo cây thu hồi trong bộ nhớ của trường. |
| snarkjs 0.8.1 | Dòng lệnh thực hiện trusted setup và sinh Verifier.sol. Trong JavaScript, groth16.fullProve tạo proof và exportSolidityCallData định dạng đối số cho Solidity. |

## 15.2. Các tệp mà mạch nhập từ circomlib/circuits

| Tệp | Phép kiểm tra và nơi sử dụng |
| --- | --- |
| poseidon.circom | Credential dùng Poseidon(1) cho holderId và Poseidon(10) cho thông điệp chứa định danh, nonce và tám thuộc tính. |
| eddsaposeidon.circom | EdDSAPoseidonVerifier kiểm tra chữ ký của trường trên thông điệp vừa tính trong Credential. |
| smt/smtverifier.circom | NotRevoked đặt fnc bằng 1 để kiểm tra nonce vắng mặt dưới gốc cây công khai. |
| bitify.circom | Num2Bits(32) giới hạn các thuộc tính trong Identity và ngưỡng trong Condition. |
| comparators.circom | IsEqual và IsZero tạo cờ lựa chọn. GreaterEqThan và LessEqThan kiểm tra hai phía của ngưỡng trong query.circom. |

## 15.3. Các mô-đun có sẵn của Node.js

| Mô-đun | Vai trò trong src/demo.js |
| --- | --- |
| node:crypto | randomBytes tạo 32 byte cho khóa ký của trường và 31 byte cho bí mật sinh viên. |
| node:net và node:fs | net mở kênh Unix socket giữa ba tiến trình. fs kiểm tra đường dẫn và đặt quyền truy cập tệp socket thành 0600. |
| node:readline và node:events | createInterface đọc từng dòng lệnh và thông điệp. once chờ các sự kiện như kết nối thành công. |
| node:child_process | spawn chạy Anvil trong suốt phiên. execFileSync gọi Forge và Cast để triển khai, gửi giao dịch và đọc trạng thái. |

## 15.4. Công cụ chạy bên ngoài Node.js

Make điều phối các lệnh. Bash chạy setup.sh và OpenSSL tạo dữ liệu ngẫu nhiên cho hai lần đóng góp. Circom biên dịch mạch thành R1CS và WASM. Trong bộ Foundry, Forge dùng trình biên dịch Solidity để xây dựng hợp đồng và triển khai, Cast giao tiếp qua RPC, còn Anvil cung cấp blockchain cục bộ cho buổi demo.

# 16. Đọc mã theo luồng dữ liệu

## 16.1. Từ mạch Circom đến kết quả xác minh

![Sơ đồ biên dịch, tạo khóa, tạo proof và xác minh Groth16](SO-DO-GROTH16.png)

### Đọc sơ đồ từ trên xuống

**Chuẩn bị.** Trong src/setup.sh, Circom tạo hai đầu ra có mục đích khác nhau. R1CS mô tả những phương trình phải đúng. WASM tính giá trị các biến cho một bộ dữ liệu cụ thể. Chỉ nhánh R1CS cần đi qua bước tạo khóa.

**Tạo khóa.** Powers of Tau cung cấp tham số cho giai đoạn đầu. Sau bước chuẩn bị phase 2, snarkjs dùng R1CS để tạo khóa Groth16 cho mạch Identity. Từ tệp zkey sau đóng góp, snarkjs xuất Verifier.sol có sẵn khóa xác minh. Khi triển khai, Forge biến mã Solidity này thành hợp đồng mà IdentityGate có thể gọi.

**Chứng minh.** Sinh viên kết hợp chứng nhận, bí mật và điều kiện hiện hành. Hàm fullProve dùng WASM để tính witness trong bộ nhớ rồi dùng zkey tạo proof. Tệp node_modules/snarkjs/src/groth16_fullprove.js thể hiện rõ hai bước này. Demo không cần lưu witness thành tệp .wtns.

**Xác minh.** Mũi tên từ máy sinh viên sang Ethereum chỉ mang ba thành phần A, B, C của proof trong đối số verify. IdentityGate lấy dữ liệu công khai từ trạng thái hợp đồng và địa chỉ gửi giao dịch. Groth16Verifier nhận đủ cả proof lẫn 28 tín hiệu để kiểm tra.

Hình minh họa dùng Groth16 theo dự án. Trong sơ đồ PLONK tham khảo, người xác minh đọc khóa từ tệp JSON. Ở đây khóa đã nằm trong mã hợp đồng, nên người gửi giao dịch không đính kèm tệp khóa.

## 16.2. Một điểm GPA đi qua những đoạn mã nào?

Giả sử trường cấp chứng nhận đầu tiên với GPA 3,50 và 120 tín chỉ. Hai bên thống nhất nhân GPA với 100 và đặt GPA tại vị trí 0. Mục tiêu là chứng minh GPA ít nhất 3,20 và số tín chỉ ít nhất 100.

### Bước 1 · Trường ký cả chứng nhận

Trong hàm issuer của src/demo.js, request là giá trị Poseidon do sinh viên tính từ bí mật và gửi cho trường. Biến nonce ban đầu bằng 0. Toán tử ++ tăng nó lên 1 trước khi tìm đường dẫn.

```js
const path = await tree.find(++nonce);
const sig = eddsa.signPoseidon(key, poseidon([request, nonce, ...attrs]));
```

Mảng attrs là [350, 120, 0, 0, 0, 0, 0, 0]. Dấu ba chấm đưa tám phần tử vào tám vị trí riêng. Trường ký một giá trị băm duy nhất chứa đủ mười đầu vào. Đường dẫn path cho biết tình trạng của nonce tại thời điểm cấp. Khi điều kiện tuyển dụng đổi, trường vẫn có thể giữ nguyên chữ ký vì ngưỡng tuyển dụng nằm ngoài thông điệp đã ký.

### Bước 2 · Mạch nối chữ ký với cây thu hồi và điểm số

Ba dòng trích từ circuits/identity.circom cho thấy mạch dùng lại dữ liệu ở đâu.

```circom
cred.revNonce <== revNonce;
rev.revNonce <== revNonce;
cond[j].attrs <== attrs;
```

Credential tính lại holderId từ bí mật rồi khôi phục đúng thứ tự mười đầu vào của hàm băm. NotRevoked dùng cùng số hiệu 1 để kiểm tra cây. Mỗi Condition đọc chính mảng attrs đã nối vào Credential. Sự liên kết này bảo đảm điểm được so sánh chính là điểm nằm trong chứng nhận mà trường ký.

### Bước 3 · Theo dõi một điều kiện trong query.circom

| Biến trong mạch | Giá trị khi xét GPA |
| --- | --- |
| index = 0 | QuinSelector tạo các cờ [1, 0, 0, 0, 0, 0, 0, 0]. Tổng có trọng số bằng 1 × 350 + 0 × 120 = 350. |
| attr = 350, value = 320 | Bộ so sánh trả về eq = 0, ge = 1, le = 0. Thuộc tính khác 0 nên vượt qua kiểm tra dữ liệu thiếu. |
| op = 3 | Mảng [1, eq, 1 − eq, ge, le] bằng [1, 0, 1, 1, 0]. Phần tử có chỉ số 3 là ge = 1, thỏa isOp.out === 1. |

Điều kiện tiếp theo chọn vị trí 1 và kiểm tra 120 ≥ 100. Sáu điều kiện còn lại có op bằng 0. Nếu chuyển ngưỡng GPA lên 360, ge sẽ bằng 0. Khi ấy chữ ký vẫn đúng nhưng mạch không thể thỏa đồng thời mọi điều kiện với chứng nhận này.

## 16.3. Từ fullProve đến isVerified

### Vì sao sinh viên tính 28 tín hiệu nhưng chỉ gửi ba đối số?

Trong src/demo.js, hàm prove đọc điều kiện bằng readPolicy rồi tạo proof. Đoạn dưới ngắt dòng để dễ đọc.

```js
const result = await groth16.fullProve(
  { ...input, ...conditions }, wasm, zkey
);
```

Kết quả chứa proof và publicSignals. Khi sinh viên chọn gui, hàm verify gọi exportSolidityCallData để sắp xếp tọa độ theo ABI của Solidity. Phép slice(0, 3) giữ lại A, B, C. Hợp đồng IdentityGate xác định phần còn lại theo trạng thái tại lúc giao dịch được thực thi.

| Vị trí trong pub | Nguồn và giá trị trong ví dụ |
| --- | --- |
| 0–1 | issuerAx và issuerAy được cố định khi triển khai. |
| 2–3 | revRoot hiện hành và địa chỉ msg.sender chuyển thành số. |
| 4–11 | condIndex bằng [0, 1, 0, 0, 0, 0, 0, 0]. |
| 12–19 | condOp bằng [3, 3, 0, 0, 0, 0, 0, 0]. |
| 20–27 | condValue bằng [320, 100, 0, 0, 0, 0, 0, 0]. |

### Hai hợp đồng phối hợp ra sao?

Trong contracts/Verifier.sol, checkField kiểm tra từng số công khai nhỏ hơn r. Hàm checkPairing bắt đầu từ điểm IC0 rồi cộng lần lượt 28 điểm IC được nhân với tín hiệu tương ứng. Chẳng hạn, ngưỡng GPA 320 ở pub[20] đi với IC21 vì IC0 đã dành cho hằng số. Hai lời gọi staticcall tới địa chỉ 7 và 6 thực hiện phép nhân vô hướng và cộng điểm. Địa chỉ 8 kiểm tra tích ghép cặp.

Trong contracts/IdentityGate.sol, hai dòng dưới quyết định giao dịch có ghi nhận sinh viên hay không.

```solidity
require(verifier.verifyProof(a, b, c, pub), "invalid proof");
verifiedVersion[msg.sender] = version;
```

Nếu verifier trả false, giao dịch hoàn tác. Một lần gửi thất bại không xóa kết quả thành công đã lưu trước đó. Khi verifier trả true, hợp đồng ghi phiên bản hiện tại cho ví gửi.

### Đọc kết quả theo thời gian

| Thao tác | version và kết quả của cùng một ví |
| --- | --- |
| Triển khai rồi đặt policy lần đầu | version tăng từ 1 lên 2. Ví chưa xác minh có giá trị mặc định 0, nên isVerified trả false. |
| Gửi proof hợp lệ | verifiedVersion của ví bằng 2. Hai giá trị trùng nhau nên isVerified trả true. |
| Trường thu hồi số hiệu 1 | tree.insert(1, 1) cập nhật cây ngoài chuỗi. Khi giao dịch đặt root mới thành công, version lên 3. Giá trị đã lưu vẫn là 2 nên isVerified trả false. |


# 17. Bản đồ mã nguồn và tài liệu tham khảo



`circuits/lib/credential.circom`: holderId, hash claim và kiểm tra EdDSA.
`circuits/lib/revocation.circom`: non-membership của nonce trong SMT.
`circuits/lib/query.circom`: selector, range check của ngưỡng và so sánh.
`circuits/identity.circom`: nối các ràng buộc và công khai 28 signal.
`contracts/IdentityGate.sol`: policy, root, challenge, version và phân quyền.
`contracts/Verifier.sol`: verifier Groth16 được sinh, chứa verification key.
`src/setup.sh`: biên dịch và setup một bên cho demo.
`src/demo.js`: cấp credential, tạo proof và tương tác blockchain.

## Tài liệu tham khảo

Circom và tạo proof: https://docs.circom.io/getting-started/proving-circuits/
Khái niệm iden3: https://docs.iden3.io/basics/key-concepts/
Identity state: https://docs.iden3.io/getting-started/identity/identity-state/
Đặc tả iden3: https://docs.iden3.io/protocol/spec/
Các mạch iden3: https://docs.iden3.io/protocol/main-circuits/
snarkjs: https://www.npmjs.com/package/snarkjs
