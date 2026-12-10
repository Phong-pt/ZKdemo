# Hust Identify

Tài liệu bàn giao cho người phát triển và coding agent. Mốc kiểm tra trên nhánh `fifth` có commit nền `bd06e08`. Bản Node.js, các corpus và các thay đổi giao diện hiện nằm trong working tree. Đọc [README](README.md) nếu chỉ cần khởi động và thử luồng chính. [Báo cáo dự án trước đó](doc%20%2B%20rag/Bao_cao_du_an_ZKdemo.docx)

## Tóm tắt dự án

Hust Identify phát triển từ bản Python mô phỏng định danh điện tử. Bài toán là cấp credential từ một hồ sơ căn cước, để người giữ thẻ chọn thông tin chia sẻ, và để bên xác minh kiểm tra chữ ký, điều kiện tuổi, hạn và trạng thái thu hồi. Dữ liệu eKYC hiện đến từ hồ sơ mẫu trong repo. Giao diện tiếp tục dùng ba cổng Wallet, Issuer và Verifier của bản cũ.

| Hạng mục | Trạng thái hiện hành |
| --- | --- |
| Mật mã AnonCreds | Đã cấp và xác minh bằng SDK native. Schema 2.0 hỗ trợ predicate tuổi, hạn thẻ và proof không thu hồi |
| W3C | Đã tạo VC/VP Data Integrity 2.0 qua Credo TS và Askar. Ví xuất được VC chứa họ tên và DID Holder |
| Phiên và đồng ý chia sẻ | Liên kết hoặc QR mở ví Holder. Phiên dùng nonce, hết hạn sau 5 phút, kết thúc một lần |
| Blockchain | Registry mặc định local. Hợp đồng cùng adapter Sepolia đã có trong mã. Bản xem thử hiện tại dùng local |
| Kiến trúc dịch vụ | Ba vai trò logic nằm chung một tiến trình Node.js. Ví giữ credential, link secret và khóa Holder ở backend |
| Bhutan NDI và Aries | Có bộ tham chiếu kỹ thuật và corpus. QR, deep link và vòng đời xử lý bất đồng bộ là các điểm tham chiếu đang áp dụng |
| Besu và thiết kế mới | Đã khảo sát repo Besu lân cận và tài liệu QBFT. Chưa nối Besu vào Hust Identify, chưa công bố giao dịch Hust Identify lên Besu và chưa thay giao diện theo kiến trúc đích |
| RAG | Bốn corpus, tổng 3.244 bản ghi. Có CLI tra cứu theo từ khóa và trả liên kết nguồn |

**Phản hồi hiện tại của chủ dự án.** Bản localhost nhìn giống phiên bản cũ. Một lần nâng cấp tiếp theo cần làm rõ quy trình và bằng chứng vận hành trên giao diện, gồm cách Issuer đăng ký schema, cách Holder nhận và trình credential, và cách Verifier chứng minh đã đọc đúng registry. Mục quan trọng nhất chưa hoàn tất là kết nối blockchain thực trong bản xem thử.

## Kiến trúc đang chạy

```mermaid
flowchart LR
    Wallet["Holder · Wallet"] -->|"/rpc"| Node["Node.js · Hust Identify"]
    Issuer["Issuer Portal"] -->|"/rpc"| Node
    Verifier["Verifier Portal"] -->|"/rpc"| Node
    Mobile["Điện thoại · QR/OCR"] -->|"/handoff/uuid"| Node
    Node --> CL["AnonCreds SDK · CL signatures và predicates"]
    Node --> Credo["Credo TS · W3C VC/VP 2.0"]
    Credo --> Askar["Askar · SQLite · Ed25519"]
    Node --> State["state.json · tails · phiên trong RAM"]
    Node -. "RPC tùy chọn" .-> Chain["Sepolia · CredentialRegistry.sol"]
```

| Vai trò | Đường dẫn | Trách nhiệm |
| --- | --- | --- |
| Holder | `/`, `/present/:sessionId` | Đăng nhập, mở khóa ví, gửi hồ sơ, nhận credential, duyệt hoặc từ chối trình chứng minh |
| Issuer operator | `/issuer` | Đối chiếu hồ sơ, duyệt cấp, từ chối, thu hồi và công bố public objects |
| Verifier | `/verifier` | Tạo yêu cầu, lấy QR hoặc URL, nhận kết quả và đọc lịch sử thuộc tài khoản mình |
| Thiết bị camera | `/mobile-capture?session=...` | Thực hiện QR/OCR tại trình duyệt và chuyển trường văn bản vào phiên handoff |
| Registry | Qua RPC nghiệp vụ | Cung cấp schema và CL public key từ local hoặc Sepolia |

HTTP phục vụ React SPA và `GET /healthz`. Vite dùng để phát triển và build frontend. WebSocket JSON-RPC mang thao tác nghiệp vụ. Giao diện Verifier chờ kết quả từ khi Holder thực sự duyệt qua liên kết. Phần điện thoại mô phỏng có nút duyệt ngay trong Verifier đã được gỡ.

### Bản đồ mã nguồn

| Đường dẫn | Vai trò |
| --- | --- |
| [backend/server.js](backend/server.js) | Entry point, static hosting, HTTP health, dispatch RPC và relay QR/OCR |
| [backend/auth.js](backend/auth.js) | Google ID token, demo token, domain verifier, operator token và WebAuthn |
| [backend/issuance.js](backend/issuance.js) | Đối chiếu hồ sơ, offer/request, duyệt cấp, nhận credential và thu hồi |
| [backend/anoncreds.js](backend/anoncreds.js) | Adapter SDK native cho schema, CL keys, cấp, tạo proof và xác minh |
| [backend/identity-dates.js](backend/identity-dates.js) | Chuẩn hóa ngày và tính ngưỡng tuổi theo lịch Việt Nam |
| [backend/revocation.js](backend/revocation.js) | Tạo revocation registry, quản lý status list, tails và holder witness |
| [backend/identity-vc.js](backend/identity-vc.js) | Credo Agent, Askar, DID key và luồng ký/xác minh W3C VC/VP |
| [backend/presentations.js](backend/presentations.js) | TTL, nonce, consent, chính sách trình chứng minh và kết quả |
| [backend/registry.js](backend/registry.js) | Đọc schema và credential definition, kiểm publisher và gửi giao dịch Sepolia |
| [backend/store.js](backend/store.js) | Snapshot JSON nguyên tử trong một tiến trình |
| [contracts/CredentialRegistry.sol](contracts/CredentialRegistry.sol) | Hợp đồng lưu public schema và public credential definition |
| [frontend/src/App.tsx](frontend/src/App.tsx) | Các route Wallet, Issuer, Verifier, trình chứng minh và mobile capture |
| [frontend/src/services/apiClient.ts](frontend/src/services/apiClient.ts) | Hợp đồng TypeScript giữa UI và backend |
| [frontend/src/services/rpc.ts](frontend/src/services/rpc.ts) | Kết nối WebSocket, ghép phản hồi theo ID và timeout |
| [tests/identity-flow.test.js](tests/identity-flow.test.js) | Kiểm thử lịch, phát hành, proof và thu hồi qua RPC thật |
| [scripts/search-docs.js](scripts/search-docs.js) | Tra cứu cục bộ trong bốn corpus JSONL |

Node yêu cầu từ 24. Stack đang ghim `@hyperledger/anoncreds-nodejs@0.6.0`, Credo TS `0.7.5`, `@openwallet-foundation/askar-nodejs@0.6.1` và `solc@0.8.39`. Đọc manifest và lockfile khi cập nhật dependency. [package.json](package.json) · [package-lock.json](package-lock.json)

## Dữ liệu, đối tượng mật mã và phân quyền

Schema AnonCreds hiện hành là `nationalIdentity` phiên bản `2.0`. Tám trường hiển thị là `cccd`, `name`, `dob`, `sex`, `nationality`, `origin`, `residence` và `expiry`. Số căn cước giữ dạng chuỗi để giữ chữ số 0 ở đầu. Ngày hiển thị dùng `DD/MM/YYYY`.

Issuer ký thêm `birth_date_yyyymmdd` và `expiry_date_yyyymmdd` khi cấp credential 2.0. Hai trường này dùng làm đầu vào predicate và bị loại khỏi danh sách trường có thể yêu cầu tiết lộ. Ngưỡng được chụp tại lúc Verifier tạo yêu cầu theo múi giờ `Asia/Ho_Chi_Minh`. Ngày sinh số phải nhỏ hơn hoặc bằng ngày cắt tuổi. Ngày hết hạn số phải lớn hơn hoặc bằng ngày hiện tại. Ngày sai lịch bị từ chối trước khi mã hóa.

Một bộ `issuer` đã lưu giữ nguyên schema và khóa qua restart. Nếu dữ liệu hiện có khởi tạo từ schema 1.0 thì các chức năng cũ vẫn chạy với bộ khóa đó. Để thử predicate và thu hồi 2.0, dùng thư mục `DATA_DIR` mới và cấp credential thử nghiệm mới. Giữ nguyên dữ liệu và bộ khóa hiện có khi thử deployment khác.

| Nơi lưu | Nội dung |
| --- | --- |
| `DATA_DIR/state.json` → `issuer` | Schema, ID, public/private definition, key correctness proof, revocation registry và status list |
| `state.json` → `wallets` | Passkey public key và counter, link secret, credential, danh tính, chỉ số thu hồi, VC W3C đã tạo và tham chiếu khóa |
| `state.json` → `issuance`, `issued` | Yêu cầu cấp, chủ ví, trạng thái, hạn, lý do và chỉ mục chống cấp trùng |
| `state.json` → `presentations` | Hạn, trạng thái, chủ phiên, định dạng, predicates và tên trường đã chia sẻ |
| `state.json` → `publication` | Địa chỉ registry cùng hash, trạng thái và số block của giao dịch công bố |
| `state.json` → `w3cIssuer` | DID và verification method công khai của issuer W3C |
| `DATA_DIR/tails/` | Tệp tails cho CL revocation |
| `DATA_DIR/credo.db` | Askar SQLite chứa khóa ký Ed25519 |
| `DATA_DIR/credo.key` | Khóa mở Askar được tạo local khi thiếu `CREDO_STORE_KEY` |
| Bộ nhớ tiến trình | WebAuthn challenge, unlock token, kết nối handoff và giá trị đã chia sẻ trong kết quả live |

`state.json` của môi trường demo chứa dữ liệu nhạy cảm và vật liệu bí mật ở cấp ứng dụng. Askar bảo vệ khóa W3C trong kho riêng. Giữ `DATA_DIR`, token, khóa và dữ liệu thực ngoài Git và corpus. Dữ liệu chi tiết của kết quả live tồn tại tối đa một giờ và chỉ phục vụ Verifier sở hữu phiên hoặc Holder đã trình diện. Lịch sử giữ verdict, tên trường và metadata nghiệp vụ.

### Xác thực

- Khi có `GOOGLE_CLIENT_ID`, backend kiểm Google ID token. Quyền Verifier lấy từ hosted domain hợp lệ và cấu hình tổ chức. Ở chế độ local khi chưa cấu hình Google, giao diện dùng tài khoản demo.
- Issuer Portal kiểm `auth.issuerToken`. Mã local mặc định là `issuer-demo-local`. Đặt `ISSUER_PORTAL_TOKEN` cho môi trường cấu hình riêng.
- WebAuthn kiểm challenge, origin, RP ID và user verification. Backend giữ khóa công khai và counter. Unlock token gắn với ví và có hạn 30 phút.
- Wallet có thể bỏ qua passkey trong demo nếu chưa đăng ký. Các thao tác cấp, nhận, xuất VC hoặc đồng ý trình diện kiểm trạng thái mở khóa nếu ví đã có passkey.
- QR trình diện mang URL với ID phiên ngẫu nhiên. Handoff camera là kênh riêng, có tối đa hai kết nối, UUID riêng và thời gian sống 15 phút. Chỉ sự kiện `front-captured` mang các trường văn bản đã lọc.

## Vòng đời nghiệp vụ

### Cấp credential AnonCreds

1. Holder bắt đầu eKYC và xác nhận tám trường hồ sơ mẫu. QR camera/OCR là một đường nhập liệu. Nút hồ sơ mẫu là đường kiểm thử cục bộ. Cả hai đi vào cùng bước xác nhận.
2. `wallet.submitIssuance` tạo hoặc dùng lại link secret, lấy offer có nonce và key correctness proof, rồi tạo credential request làm mù. Trạng thái ban đầu là `pending` và thời hạn là 15 phút.
3. Issuer kiểm hồ sơ, hiệu lực yêu cầu và số căn cước đã cấp. `issuer.approve` gọi SDK tạo chữ ký CL. Với registry có revocation, issuer cấp một chỉ số trong danh sách. Chữ ký và chỉ mục chống cấp trùng được lưu cùng lần cập nhật.
4. Sau khi thấy `signed`, Holder gọi `wallet.completeIssuance`. SDK dùng request metadata và link secret để xử lý chữ ký, lưu credential đã xử lý và chuyển thành `issued`. Các vật liệu trao đổi tạm được dọn. Holder có thể hủy yêu cầu còn `pending`, Issuer có thể từ chối với lý do hiển thị ở hồ sơ.

### Trình chứng minh AnonCreds

1. Verifier chọn các thuộc tính hoặc điều kiện và tạo phiên. Backend kiểm schema đang hoạt động, cố định credential definition và ngưỡng predicates, sinh nonce và giới hạn phiên 5 phút.
2. Holder mở QR hoặc URL, đăng nhập, xem mục đích, chọn trường đồng ý chia sẻ và duyệt hoặc từ chối. Backend giới hạn tiết lộ ở tập con Verifier đã yêu cầu.
3. SDK dùng credential và link secret tạo proof. Nếu yêu cầu `notRevoked`, Holder tạo witness với tails và status list gần nhất của local registry. Verifier dùng cùng yêu cầu, public objects và status list khi xác minh. Khi proof có trường tiết lộ, backend kiểm raw và encoded tương ứng trước khi trả kết quả.
4. Phiên thành công chuyển sang `verified`, proof sai chuyển sang `rejected`, Holder từ chối chuyển sang `declined`. Phiên chờ quá hạn hiển thị `expired`. Backend loại nonce khỏi trạng thái sau khi hoàn tất. QR mở lại không thể tiêu thụ phiên đã kết thúc.

| Điều kiện | Cách hiện thực |
| --- | --- |
| `credValid` | Xác minh chữ ký CL và credential definition đã tin cậy |
| `age` | Chứng minh ngày sinh số ở trước hoặc bằng ngưỡng. `minimum_age` nhận số nguyên từ 13 đến 99. Yêu cầu tuổi loại ngày sinh gốc khỏi các trường tiết lộ |
| `unexpired` | Chứng minh ngày hết hạn đã ký ở sau hoặc bằng ngày tại thời điểm tạo yêu cầu |
| `notRevoked` | Xác minh non-revocation proof với accumulator và status list |
| Thu hồi | Issuer thao tác sau khi ví nhận credential. SDK cập nhật accumulator. Backend ngăn credential bị thu hồi tạo lượt trình hoặc xuất VC mới trong Hust Identify |

### W3C Verifiable Credential và Presentation 2.0

- `wallet.exportW3c` hoặc lượt trình đầu tạo credential họ tên theo dữ liệu đã được Issuer duyệt. Credo TS tạo DID key riêng cho issuer và Holder. Askar giữ khóa Ed25519. Credential dùng context `https://www.w3.org/ns/credentials/v2` và chữ ký Data Integrity `eddsa-jcs-2022`.
- VC mang họ tên, DID của Holder, issuer, giai đoạn hiệu lực và proof. Định dạng W3C hiện yêu cầu Holder đồng ý gửi toàn bộ credential họ tên đã ký. Dùng luồng AnonCreds khi cần predicate tuổi hoặc ẩn giá trị thuộc tính.
- Khi Holder duyệt, Credo ký VP bằng khóa Holder với challenge phiên và domain `urn:nxcred:verifier`. Verifier xác minh chữ ký VC, issuer trong trust list, hạn, chữ ký Holder, chủ thể VC và challenge VP.
- Quyết định thu hồi hiện có hiệu lực với luồng W3C trong Hust Identify khi xuất và trình credential. VC đã xuất chưa mang trạng thái thu hồi công khai để một Verifier bên ngoài tự tra.

## API và Registry

WebSocket `/rpc` dùng JSON-RPC 2.0 với `id` chuỗi, `params.input` và `params.auth`. Kết quả trả trong `result`. Lỗi nghiệp vụ có `error.data.status`. Tài khoản dùng `token`, Issuer dùng `issuerToken`, thao tác ví đã khóa cần `walletUnlock`.

```json
{
  "jsonrpc": "2.0",
  "id": "req-1",
  "method": "presentation.create",
  "params": {
    "input": {
      "name": "Kiểm tra đủ 18 tuổi",
      "format": "anoncreds",
      "revealed_attrs": [],
      "conditions": ["age", "unexpired", "notRevoked"],
      "minimum_age": 18
    },
    "auth": { "token": "<verifier-token>" }
  }
}
```

| Nhóm | Phương thức |
| --- | --- |
| Cấu hình công khai | `system.config`, `registry.schema`, `registry.schemas` |
| eKYC | `ekyc.lookup`, `ekyc.demoRecord` |
| Ví và cấp | `wallet.me`, `wallet.submitIssuance`, `wallet.currentIssuance`, `wallet.getIssuance`, `wallet.cancelIssuance`, `wallet.completeIssuance`, `wallet.exportW3c` |
| Passkey | `passkey.registerOptions`, `passkey.register`, `passkey.loginOptions`, `passkey.login`, `passkey.skip` |
| Issuer | `issuer.list`, `issuer.inspect`, `issuer.approve`, `issuer.reject`, `issuer.revoke`, `issuer.registry`, `issuer.publish` |
| Verifier và trình diện | `verifier.login`, `presentation.create`, `presentation.list`, `presentation.get`, `presentation.approve`, `presentation.decline` |

### Blockchain hiện tại

`CredentialRegistry.sol` giữ schema JSON và public credential definition JSON. Nhà triển khai contract là publisher. Schema có thể được dùng lại với cùng nội dung. Definition đã công bố giữ nguyên theo ID. Backend lưu transaction hash và block khi có biên nhận, rồi đọc lại contract để đối chiếu issuer, schema và definition.

`backend/registry.js` đang cố định Ethereum Sepolia, chain ID `11155111`. Cấu hình `SEPOLIA_RPC_URL` và `CREDENTIAL_REGISTRY_ADDRESS` cho đường đọc. Nếu triển khai hoặc đăng ký bằng backend, dùng tài khoản testnet được cấp gas và có quyền publisher qua `ISSUER_PRIVATE_KEY`. `AUTO_PUBLISH_REGISTRY=true` bật công bố lúc khởi động. Chế độ mặc định đọc public objects local. Các trường định danh cá nhân, credential cá nhân, proof và khóa riêng ở ngoài chain.

Bản localhost đang mở chưa dùng RPC Sepolia và chưa có receipt blockchain của Hust Identify. Revocation registry definition, status list và tails hiện nằm ở local. Link explorer trong frontend đang giả định Sepolia. Blockchain Besu lân cận là một hạ tầng riêng với dữ liệu riêng.

## Chạy thử và kiểm tra

Bản xem thử đang dùng image `nxcred-local:framework-validation`, container `c0106e345b89`, cổng loopback `32769`. Đây là thông tin của lần chạy hiện tại. Cổng có thể đổi khi tạo container mới. [Wallet](http://localhost:32769/) · [Issuer](http://localhost:32769/issuer) · [Verifier](http://localhost:32769/verifier)

```sh
npm ci
npm --prefix frontend ci
npm --prefix frontend run build
npm test
npm start
```

`npm start` phục vụ bản build tại cổng 8000 mặc định. Chế độ Compose dùng cổng loopback 8090 và volume `state`. Profile `tls` bật proxy HTTPS tại 8443 khi được chỉ định. Dùng localhost hoặc HTTPS để thử camera và passkey. [Dockerfile](Dockerfile) · [Docker Compose](docker-compose.yml) · [Cấu hình Render](render.yaml)

| Cấu hình | Ý nghĩa |
| --- | --- |
| `HOST`, `PORT`, `STATIC_DIR` | Địa chỉ, cổng và thư mục static khi chạy backend trực tiếp |
| `DATA_DIR` | Vị trí state, tails và kho Askar. Đổi thư mục khi cần một môi trường local sạch |
| `GOOGLE_CLIENT_ID`, `VERIFIER_TRUSTED_DOMAINS_JSON` | Cấu hình đăng nhập Google và tổ chức Verifier |
| `ISSUER_PORTAL_TOKEN` | Token quyền operator |
| `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` | RP ID và các origin hợp lệ cho passkey |
| `CREDO_STORE_KEY` | Khóa mở kho Askar khi quản lý qua cấu hình |
| `ANONCREDS_ISSUER_ID` | Issuer ID dùng lúc khởi tạo một bộ credential definition mới |
| `SEPOLIA_RPC_URL`, `ISSUER_PRIVATE_KEY`, `CREDENTIAL_REGISTRY_ADDRESS`, `AUTO_PUBLISH_REGISTRY` | Kết nối, ký, chọn contract và tự công bố registry Sepolia |

### Bài thử qua giao diện

1. Wallet dùng tài khoản mẫu và gửi hồ sơ. Issuer đăng nhập bằng mã demo, chọn hồ sơ và duyệt. Holder quay lại Wallet để nhận credential.
2. Verifier tạo yêu cầu AnonCreds với tuổi tối thiểu 18. Chọn credential hợp lệ, không thu hồi và không yêu cầu ngày sinh. Mở QR ở phiên trình duyệt khác, chọn đúng tài khoản Holder và đồng ý. Kết quả tuổi xuất hiện với tập giá trị được tiết lộ rỗng nếu đã bỏ toàn bộ trường.
3. Tạo yêu cầu định dạng W3C VC 2.0. Holder xác nhận chia sẻ họ tên và DID. Quan sát kết quả Verifier. Có thể tải VC JSON từ Wallet và kiểm tra dạng `DataIntegrityProof`.
4. Thu hồi credential từ Issuer. Thử tạo và duyệt một yêu cầu mới từ cùng ví. Backend từ chối credential đã thu hồi.
5. Trong bản local mới cần dùng credential 2.0. Hồ sơ mẫu đã quá hạn không phù hợp cho kịch bản xác minh hạn hoặc xuất VC W3C.

### Bằng chứng đã có

| Kiểm tra | Kết quả |
| --- | --- |
| `npm test` | Kiểm thử ranh giới lịch và tích hợp Issuer → Holder → Verifier qua RPC thật, gồm W3C, non-revocation và thử lại phiên đã dùng |
| Build frontend | TypeScript và Vite tạo bundle được |
| Chromium | Hai luồng QR thật chạy với Holder và Verifier ở hai phiên độc lập |
| W3C âm tính | Thay challenge hoặc sửa họ tên trong VC khiến VP bị từ chối |
| Docker | Image build được. AnonCreds native và Credo VC/VP chạy trong container đã tắt mạng |
| Bản xem thử | `/healthz`, Wallet, Issuer và Verifier đã trả HTTP 200 |
| Cảnh báo | Vite còn báo kích thước bundle. Lint có cảnh báo React. `npm audit` còn báo các phụ thuộc gián tiếp trong cây Credo, tar và ws |
| Mạng đích | Chưa nghiệm thu triển khai thật trên Sepolia hoặc Besu cho bản hiện hành. Chưa kết nối dịch vụ định danh quốc gia |

## Tài liệu tham chiếu và RAG

| Nguồn | Bản lưu trong repo | Mục đích |
| --- | --- | --- |
| AnonCreds v1.0 Draft | [Đặc tả HTML](doc%20%2B%20rag/standards/anoncreds/published/index.html) · [Mã nguồn](doc%20%2B%20rag/standards/anoncreds/source/README.md) · [DOCX](doc%20%2B%20rag/AnonCreds-Specification-v1.0.docx) · [158 đoạn](doc%20%2B%20rag/anoncreds-spec.v1.0.rag.jsonl) | Setup, CL issuance, predicate, presentation và revocation |
| W3C | [Mục lục W3C](doc%20%2B%20rag/standards/README.md#w3c) | VC Data Model 2.0, DID Core, Data Integrity, Bitstring Status List và BBS draft |
| Aries và ACA-Py | [Mục lục](doc%20%2B%20rag/standards/aries/README.md) · [3.003 đoạn](doc%20%2B%20rag/aries.rag.jsonl) | 134 RFC, gồm AIP, Out-of-Band, Issue Credential 2.0 và Present Proof 2.0. Hướng dẫn controller lấy từ ACA-Py 1.6.3 |
| Bhutan NDI case study | [PDF v1.0](doc%20%2B%20rag/Bhutan-NDI-Case-Study-v1.0.pdf) · [27 bản ghi theo trang](doc%20%2B%20rag/bhutan-ndi-case-study.v1.0.rag.jsonl) | Hệ sinh thái định danh, Foundational ID, quản trị, onboarding và trust registries |
| Bhutan NDI kỹ thuật | [Mục lục](doc%20%2B%20rag/standards/bhutan-ndi/README.md) · [56 bản ghi](doc%20%2B%20rag/bhutan-ndi-technical-docs.rag.jsonl) | 37 trang, 18 nguồn liên kết và 25 endpoint Swagger về OAuth, Issuer, Verifier, Webhook, NATS, QR/deep link, schema và ví |

```sh
npm run docs:search -- "AnonCreds revocation registry definition"
npm run docs:search -- "Bhutan NDI deep link response_code"
npm run docs:search -- "Aries present proof 0454"
```

CLI đọc JSONL, ưu tiên từ khóa trong tiêu đề và phân mục, trả tối đa năm đoạn với URL nguồn. Dữ liệu này hỗ trợ nghiên cứu và bàn giao. Ứng dụng credential xử lý yêu cầu bằng SDK và quy tắc xác minh trong backend.

Giữ `id`, `section`, `source`, `version`, `part`, `parts` và `source_sha256` khi đưa corpus vào công cụ khác. Với Aries, dùng thêm `rfc_number` và `status` để xem vòng đời RFC. Với Bhutan NDI, `source_asset` ghi nguồn nội dung cho các trang con trả 404 khi mở trực tiếp. Corpus Bhutan gồm bản tóm tắt có dẫn nguồn và ví dụ Authentication chuẩn hóa từ bản đọc offline.

Phân biệt định dạng khi tra tài liệu. Ví dụ biểu diễn W3C trong đặc tả AnonCreds sử dụng context VC v1. Luồng Credo hiện tại dùng W3C VC Data Model 2.0 và `eddsa-jcs-2022`. Issue Credential 2.0 và Present Proof 2.0 là phiên bản của từng giao thức Aries. Nếu dùng DIDComm, xác định riêng phiên bản lớp nhắn tin và các format attachments mà hai agent cùng hỗ trợ. [Đặc tả AnonCreds](https://anoncreds.github.io/anoncreds-spec/) · [W3C EdDSA](https://www.w3.org/TR/vc-di-eddsa/) · [Aries RFCs](https://identity.foundation/aries-rfcs/latest/) · [Bhutan NDI](https://docs.bhutanndi.com/)

## Phần tiếp theo đang thiết kế

### Mốc 1 · Besu làm Verifiable Data Registry của bản xem thử

- Dựng một mạng Besu local dành riêng cho Hust Identify, có chain ID và dữ liệu riêng. Repo `~/Documents/Besu` đang được khảo sát để tham khảo hạ tầng hiện có.
- Tách cấu hình RPC, chain ID, nhãn mạng và URL explorer khỏi Sepolia. Cho phép chọn backend registry rõ ràng. Đường kiểm chứng blockchain phải hiện lỗi khi không đọc được chain hoặc khi nội dung contract lệch.
- Triển khai contract, công bố schema và credential definition, ghi receipt, sau đó đọc lại theo ID. UI cần hiện mạng, chain ID, địa chỉ hợp đồng, issuer, fingerprint, hash và block của giao dịch thực.
- Thiết kế mở rộng registry cho revocation definition và status list. Chọn cách công bố contents hoặc hash với vị trí nội dung mà Holder và Verifier truy được. Dùng danh sách blockchain làm nguồn xác minh khi chọn chế độ on-chain và xử lý retry nhất quán giữa giao dịch và state local.
- Tiêu chí nghiệm thu gồm một luồng cấp → công bố → trình chứng minh → đọc lại từ Besu, một tình huống thiếu hoặc lệch registry bị từ chối và kiểm tra payload on-chain chỉ chứa dữ liệu công khai. [Besu QBFT](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft) · [AnonCreds Revocation Data Flow](doc%20%2B%20rag/standards/anoncreds/source/spec/data_flow_revocation.md)

### Mốc 2 · Quy trình nhìn thấy được theo mô hình Bhutan NDI

- Thiết kế trang tổng quan kiến trúc riêng cho Hust Identify để người dùng thấy ba vai trò, registry đang hoạt động và đường đi của dữ liệu. Giữ luồng cấp và kiểm chứng hiện có làm nền.
- Hiển thị timeline nghiệp vụ với ID phiên xuyên suốt offer, chấp nhận, cấp, proof request, consent và verdict. Lấy trạng thái từ backend và giao dịch thực.
- Phân biệt QR dùng hai thiết bị với deep link trả về trên cùng thiết bị. Làm rõ màn xem và chấp thuận của Holder. Nếu thêm redirect callback, ràng buộc URL đăng ký, kết quả dùng một lần và thread ID theo thiết kế được duyệt.
- Đánh giá webhook hoặc NATS cho thông báo bất đồng bộ và quy tắc retry. Triển khai Relationship DID khi có mục tiêu gửi lặp lại qua quan hệ. Tài liệu Bhutan là nguồn tham chiếu cho quy trình và API. [Issuer Service](https://docs.bhutanndi.com/category/issuer-service) · [Verifier Service](https://docs.bhutanndi.com/category/verifier-service)

### Mốc 3 · Tương tác giữa các agent độc lập

- Chốt framework và giao thức trao đổi trước khi tách thành phần. Credo đã được tích hợp ở W3C VC/VP. ACA-Py và Aries RFC được dùng để đối chiếu hội thoại cấp và trình chứng minh.
- Đưa việc giữ link secret và khóa Holder vào ví độc lập nếu mục tiêu là ranh giới tin cậy thực giữa các vai. Khi tách service, giữ nguyên chính sách selective disclosure, trust list, nonce và kiểm tra thu hồi.
- Kiểm thử bằng chứng bên ngoài tiến trình hiện tại và ghi rõ phiên bản framework, DID method, dạng attachment và registry đã kiểm thử. Tích hợp eKYC thật hoặc API Bhutan NDI cần quyền đối tác và môi trường được cấp. [Aries RFCs và ACA-Py](doc%20%2B%20rag/standards/aries/README.md)

Ưu tiên chứng minh tuyến sử dụng thật bằng receipt và kết quả xác minh trước khi đánh dấu một mốc là xong. Khi cập nhật file này, giữ các phần “đang chạy”, “đã kiểm thử” và “đang thiết kế” khớp với hiện trạng repo.
