# Bhutan NDI Technical Documentation

Tài liệu tích hợp bằng tiếng Việt cho ZKdemo. Bao phủ 37 URL trong sitemap, gồm trang mẫu Markdown, và các tài liệu kỹ thuật được dẫn từ những trang này. Mở các liên kết nguồn để đọc nguyên văn và xem ví dụ đầy đủ. [Sitemap công bố](https://docs.bhutanndi.com/sitemap.xml) · [Trang tài liệu](https://docs.bhutanndi.com/)

Web server trả HTTP 404 cho 22 URL con khi truy cập trực tiếp. Nội dung của chúng vẫn có trong các tệp JavaScript công khai mà website tải khi điều hướng. Các mục tương ứng có liên kết tới danh mục để mở bằng menu và liên kết đến tệp nguồn đã kiểm tra.

[Corpus RAG](../../bhutan-ndi-technical-docs.rag.jsonl) lưu bản ghi cho từng trang, từng nguồn kỹ thuật và ví dụ HTTP trích từ bản đọc offline của trang Authentication. Với các trang con trả 404, trường source_asset trỏ thẳng đến tệp nội dung. Các bảng Swagger phản ánh hợp đồng công bố cho môi trường tích hợp. [Case study Bhutan NDI](../../Bhutan-NDI-Case-Study-v1.0.pdf) mô tả bối cảnh và mô hình quản trị. Nền tảng giao thức và mật mã có trong [tài liệu Aries](../aries/README.md) và [AnonCreds/W3C](../README.md).

## Tài liệu theo từng trang

### Kỹ thuật tích hợp

#### Khởi đầu

Ứng dụng đối tác dùng REST qua HTTPS, gửi và nhận JSON. Bộ hướng dẫn mô tả môi trường tích hợp và kiểm thử. Việc đưa kết nối lên production cần phối hợp với Bhutan NDI.

[Trang chính thức](https://docs.bhutanndi.com/)

### Xác thực API

#### Authentication Service

AWS Cognito cấp JWT qua OAuth 2.0 client credentials. POST /authentication/v1/authenticate nhận client_id, client_secret và grant_type=client_credentials. Ứng dụng gửi access token trong Authorization cho các API NDI. Token thiếu, hết hạn hoặc không hợp lệ dẫn đến HTTP 401.

[Trang chính thức](https://docs.bhutanndi.com/authentication) · [Authentication Swagger](https://staging.bhutanndi.com/authentication/swagger)

Ví dụ lấy access token từ bản đọc offline của Authentication Service. Các giá trị CLIENT_ID và CLIENT_SECRET là placeholder.

```http
POST /authentication/v1/authenticate HTTP/1.1
Host: staging.bhutanndi.com
accept: */*
Content-Type: application/json

{
  "client_id": "<CLIENT_ID>",
  "client_secret": "<CLIENT_SECRET>",
  "grant_type": "client_credentials"
}
```

### Issuer

#### Danh mục Issuer

Bao quát tạo Relationship, phát hành VC, gửi offer qua Relationship DID và quản lý trạng thái credential. Điều hướng sang năm trang chi tiết của Issuer.

[Trang chính thức](https://docs.bhutanndi.com/category/issuer-service)

#### Giới thiệu Issuer

Ứng dụng tương quan phản hồi ví bằng threadId trên Webhook hoặc NATS. Đội NDI hỗ trợ đăng ký và chứng thực schema cùng Credential Definition. Khi phát hành cần CredDef ID hợp lệ và tên thuộc tính phân biệt chữ hoa, chữ thường.

[Trang chính thức](https://docs.bhutanndi.com/issuer/) · [Mở qua menu](https://docs.bhutanndi.com/category/issuer-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/70a708c2.3314aa6a.js) · [Issuer Swagger](https://demo-client.bhutanndi.com/issuer/swagger)

#### Issue Credential

POST /issuer/v1/issue-credential tạo offer để ví nhận VC. Tài liệu dùng chứng chỉ học tập làm ví dụ. Phản hồi có credInviteURL để tạo QR, deepLinkURL cho cùng thiết bị, issueCredThreadId để nhận sự kiện và có thể có relationshipDid cùng revocationId.

[Trang chính thức](https://docs.bhutanndi.com/issuer/issuecred) · [Mở qua menu](https://docs.bhutanndi.com/category/issuer-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/c509018f.477f696b.js) · [Sơ đồ cấp VC](https://drive.google.com/file/d/1IvA_GWL50Nc26ZGjgaoU9X_14je6XhVP/view)

#### Issue Credential using Relationship

Dùng Relationship DID đã có để gửi offer trực tiếp đến ví. Ứng dụng theo dõi issueCredThreadId và lưu revocationId nếu được trả về.

[Trang chính thức](https://docs.bhutanndi.com/issuer/issuecredrelationship) · [Mở qua menu](https://docs.bhutanndi.com/category/issuer-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/d13808e5.f0abe6ab.js)

#### Credential Revocation Flow

Cần Credential Definition hỗ trợ thu hồi. Lưu revocationId khi cấp và dùng POST /issuer/v1/revoke_suspend cho thao tác trạng thái. ACTIVE có thể chuyển sang SUSPENDED hoặc REVOKED. SUSPENDED có thể trở lại ACTIVE hoặc chuyển sang REVOKED. REVOKED là trạng thái cuối. Ví không thể trình proof từ credential bị treo hoặc bị thu hồi.

[Trang chính thức](https://docs.bhutanndi.com/issuer/credrevocationflow) · [Mở qua menu](https://docs.bhutanndi.com/category/issuer-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/26a26dac.e0246f16.js)

#### Relationship / Connection

POST /issuer/v1/connection tạo lời mời. Dùng connectionUrl cho QR hoặc deepLinkURL cho cùng thiết bị, rồi đối chiếu sự kiện theo threadId. Relationship DID có thể dùng lại để gửi proof request hoặc credential offer. Nếu người dùng xóa quan hệ trong ví thì DID cũ mất hiệu lực.

[Trang chính thức](https://docs.bhutanndi.com/issuer/relationship_connection) · [Mở qua menu](https://docs.bhutanndi.com/category/issuer-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/b1c1eb5c.887cd921.js)

### Verifier

#### Danh mục Verifier

Bao quát yêu cầu proof, lấy chi tiết, quay về ứng dụng qua deep link, gửi qua Relationship DID, kiểm tra issuer, xác thực sinh trắc, Image VC và OTP.

[Trang chính thức](https://docs.bhutanndi.com/category/verifier-service)

#### Giới thiệu Verifier

Verifier chọn các thuộc tính từ schema để yêu cầu dữ liệu phù hợp mục đích xác minh. Tài liệu cũng mô tả thuộc tính tự khai báo và yêu cầu schema_name trong restrictions cho loại thuộc tính này.

[Trang chính thức](https://docs.bhutanndi.com/verifier/) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/b30a6f42.61025a99.js) · [Verifier Swagger](https://demo-client.bhutanndi.com/verifier/swagger)

#### Proof Request

POST /verifier/v1/proof-request khởi tạo yêu cầu, trả proofRequestURL để hiện QR, deepLinkURL để mở ví và proofRequestThreadId để nhận sự kiện. Có thể gửi redirectUri HTTPS đã đăng ký nếu mở ví trên cùng thiết bị. redirectUri áp dụng cho deep link, còn luồng Relationship gửi trực tiếp vào ví.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofrequest) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/5088d7e6.0fd2a9ce.js) · [Sơ đồ Proof Request](https://drive.google.com/file/d/1yn9Pf4vB4AA_OaV9oCTaBUZvy7zonXnK/view)

#### Deep Link Auto-Redirection

Đăng ký trước URL quay về HTTPS với NDI. Lưu thread của phiên ở backend. Sau khi người dùng chia sẻ, ví mở redirectUri với response_code dùng một lần. GET /verifier/v1/proof-result nhận code và phục vụ chuyển tiếp trạng thái. Khi hoàn tất, đối chiếu threadId với phiên rồi gọi GET /verifier/v1/proof-request/{threadId}/presentation để quyết định kết quả. Với 410 ở bước đổi code, có thể lấy presentation theo thread đã lưu. Presentation trả 409 khi còn xử lý và 503 khi có lỗi tạm thời.

[Trang chính thức](https://docs.bhutanndi.com/verifier/deeplinkredirect) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/9dd61546.3f42d330.js)

#### Get Proof Request

GET /verifier/v1/proof-request tra chi tiết theo threadId hoặc id. Tài liệu minh họa ProofInvitationCreated khi đang chờ và ProofValidated khi proof đã được kiểm tra. relationshipDid có thể xuất hiện ở bản ghi đã xác minh.

[Trang chính thức](https://docs.bhutanndi.com/verifier/getproofrequest) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/303ae310.1b46b608.js)

#### Proof Request using Relationship

Gửi yêu cầu trực tiếp tới ví bằng Relationship DID đã có. Tiếp tục theo dõi proofRequestThreadId để nhận kết quả.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofrequestrelationship) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/a5182d71.eab7a350.js)

#### Proof Request using NDI Biometric Authentication

Tài liệu mô tả dùng authenticationLevel cho proof request yêu cầu xác thực sinh trắc bổ sung. Ví NDI thực hiện kiểm tra liveness và đối chiếu với dữ liệu đã đăng ký của chính phủ Bhutan.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofrequestbiometric) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/0ec448a7.f3d87ece.js)

#### Proof Request for Image VC

Ảnh nằm trong nhóm credential tự khai báo của ví. Thêm thuộc tính ảnh cùng schema ID vào proof request. Theo tài liệu, dữ liệu ảnh được trả dạng Base64 qua webhook trong kết quả presentation cần đọc dưới dạng danh sách.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofrequestimagevc) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/bfb36a4c.cb5468b5.js)

#### Proof Constraints with Issuer DID

Có thể ràng buộc đồng thời schema và issuer DID để chỉ chấp nhận credential từ đơn vị phát hành được chọn, kể cả khi nhiều issuer dùng chung schema.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofconstraints) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/d3132ceb.e00eaf1a.js)

#### NDI OTP Authentication

POST /verifier/v1/ask-question chuyển yêu cầu OTP đến ví qua Relationship DID có từ proof trước. Ứng dụng đối tác chịu trách nhiệm tạo, lưu và kiểm tra OTP theo quy trình của mình.

[Trang chính thức](https://docs.bhutanndi.com/verifier/proofotp) · [Mở qua menu](https://docs.bhutanndi.com/category/verifier-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/b1be010f.ff85d0f0.js)

### Webhook

#### Danh mục Webhook

Bao quát cấu hình xác thực callback, đăng ký, subscribe, nhận phản hồi, retry, unsubscribe và phát triển với ngrok.

[Trang chính thức](https://docs.bhutanndi.com/category/webhook-service)

#### Giới thiệu Webhook

Cấp credential, tạo quan hệ và trình proof là tác vụ bất đồng bộ. Ứng dụng nhận trạng thái sau đó qua callback công khai đã đăng ký.

[Trang chính thức](https://docs.bhutanndi.com/webhook/intro) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/da60ef43.1186b843.js) · [Webhook Swagger](https://demo-client.bhutanndi.com/webhook/swagger/)

#### Webhook Authentication

Đăng ký callback cùng cấu hình OAuth2. Tài liệu có hai mẫu OAuth2 v1 và v2. Webhook Swagger mô tả các cấu hình được chấp nhận khi đăng ký hoặc cập nhật webhook.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookauth) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/42faeb96.58180d28.js)

#### Webhook Service Flow

Đăng ký endpoint nhận webhook để lấy webhookId. Subscribe bằng webhookId và threadId của giao dịch. Dịch vụ sử dụng token còn hạn, lấy token mới hoặc dùng token cố định theo cấu hình. Backend nhận sự kiện qua Authorization, xác thực và trả 202. Unsubscribe khi phiên hoàn tất.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookserviceflow) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/bcb90215.7dea5d74.js)

#### Subscribing to Webhook

POST /webhook/v1/subscribe gắn đăng ký nhận sự kiện với thread của Relationship, Proof Request hoặc Credential Offer.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhooksubscribe) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/9e829d31.5d9fbf0f.js)

#### Unsubscribing from Webhook

POST /webhook/v1/unsubscribe kết thúc việc nhận sự kiện sau khi luồng đã xong.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookunsubscribe) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/e0aa9ee0.632df41f.js)

#### Webhook Responses

Tách ba nhóm sự kiện là Relationship Status, Present Proof Status và Credential Offer Status. Quan hệ có thể mới hoặc đã tồn tại. Proof có thể thành công hoặc bị từ chối hay xác minh thất bại. Credential Offer có trạng thái phía người dùng đã chấp nhận hoặc từ chối.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookresponses) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/c49fc97c.d523d319.js)

#### Webhook Retries

Dịch vụ thử gửi lại tối đa 10 lần sau lỗi. Khoảng chờ bắt đầu ở 2 giây, tăng gấp đôi và dừng ở mức 30 giây. HTTP 202 xác nhận ứng dụng đã nhận sự kiện.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookretries) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/9dfd2100.ae11ccad.js)

#### Webhook Development using ngrok

Trong môi trường phát triển, tạo URL HTTPS chuyển tiếp về cổng ứng dụng cục bộ rồi sử dụng URL callback của ứng dụng để đăng ký webhook.

[Trang chính thức](https://docs.bhutanndi.com/webhook/webhookngrok) · [Mở qua menu](https://docs.bhutanndi.com/category/webhook-service) · [Tệp nội dung công khai](https://docs.bhutanndi.com/assets/js/6ec0796c.edc94c7e.js)

### NATS

#### Danh mục NDI NATS

Bao quát cấu hình kết nối, xác thực bằng NKey và payload sự kiện phản hồi từ ví.

[Trang chính thức](https://docs.bhutanndi.com/category/ndi-nats-server)

#### Giới thiệu NATS

NDI dùng NATS theo mô hình publish/subscribe. Ứng dụng đăng ký subject thích hợp để nhận phản hồi đến từ ví.

[Trang chính thức](https://docs.bhutanndi.com/nats/intro)

#### NATS Connection Configuration

Staging công bố WebSocket wss://natsdemoclient.bhutanndi.com. Subject theo threadId của giao dịch. Bhutan NDI cấp NKey seed cho từng client.

[Trang chính thức](https://docs.bhutanndi.com/nats/natsconnconfig)

#### NATS Authentication

Client dùng NKey seed khi thiết lập kết nối và quản lý seed như bí mật. Tài liệu tham chiếu cơ chế NKey và ví dụ thư viện Node.js.

[Trang chính thức](https://docs.bhutanndi.com/nats/natsauthentication)

#### NATS Responses

Mẫu Present Proof minh họa sự kiện khi người dùng đã chia sẻ presentation. Tài liệu liên kết nats.js để tra publish/subscribe và services.

[Trang chính thức](https://docs.bhutanndi.com/nats/natsresponses)

### Ví và schema

#### QR Code and Deep Link

Dùng QR khi website và ví ở hai thiết bị. Dùng deep link do API trả về khi website và ví cùng thiết bị. Có thể cấu hình redirectUri cho proof qua deep link và nhận response_code sau khi ví quay lại.

[Trang chính thức](https://docs.bhutanndi.com/qrcode)

#### Schema and Credential Definition

Schema mô tả tập thuộc tính VC. Bhutan NDI chứng thực schema trên ledger. Bảng staging cung cấp danh mục schema, thuộc tính, khả năng thu hồi và URL định nghĩa để tra cứu.

[Trang chính thức](https://docs.bhutanndi.com/schema) · [Bảng schema staging](https://docs.google.com/spreadsheets/d/1jLKahG_mTGIzr2MNm1hUka3GQ1vu3QOa2XdK5gv6Eio/edit)

#### Bhutan NDI Wallet

Ví di động nhận, lưu và chia sẻ credential. Tài liệu nói Foundational ID và Permanent Address được cấp sau onboarding thành công. Trang có chỉ dẫn thử nghiệm cho Android, iOS và dữ liệu demo.

[Trang chính thức](https://docs.bhutanndi.com/ndiwallet) · [Android demo trên Google Drive](https://drive.google.com/file/d/11KgmWuyGQnJitKrpMHdsG3W4in16Id93/view) · [iOS demo trên TestFlight](https://testflight.apple.com/join/vnBGUefR)

#### Terminologies

Giải thích các thuật ngữ Bhutan NDI Wallet, Verifiable Credential, Deep Link, Client Application và Decentralized Identifier.

[Trang chính thức](https://docs.bhutanndi.com/terminologies)

### Trang mẫu

#### Markdown page example

Trang ví dụ Docusaurus nằm trong sitemap. Trang minh họa nội dung Markdown đơn giản và không có thông tin tích hợp NDI.

[Trang chính thức](https://docs.bhutanndi.com/markdown-page)

## Nguồn kỹ thuật liên kết

### Authentication Service Swagger

Các endpoint và mã phản hồi trong Swagger tích hợp.

| Phương thức | Đường dẫn | HTTP được khai báo |
| --- | --- | --- |
| POST | /authentication/v1/authenticate | 201 |
| GET | /authentication/v1/user | 200 |
| GET | /authentication/v1/health | 200, 503 |

[Nguồn chính thức](https://staging.bhutanndi.com/authentication/swagger) · [Tệp tham chiếu](https://staging.bhutanndi.com/authentication/swagger/swagger-ui-init.js)

### NDI Issuance Service Swagger

Các endpoint và mã phản hồi trong Swagger tích hợp.

| Phương thức | Đường dẫn | HTTP được khai báo |
| --- | --- | --- |
| GET | /issuer/v1/health | 200, 503 |
| POST | /issuer/v1/issue-credential | 200 |
| POST | /issuer/v1/revoke_suspend | 201 |
| POST | /issuer/v1/connection | 201 |
| GET | /issuer/v1/connection | 200 |
| GET | /issuer/v1/credential-definition/domainDID/{ddid} | 200 |
| GET | /issuer/v1/credential-definition/credDefID/{id} | 200 |
| GET | /issuer/v1/Schema/schema | 200 |

[Nguồn chính thức](https://demo-client.bhutanndi.com/issuer/swagger) · [Tệp tham chiếu](https://demo-client.bhutanndi.com/issuer/swagger/swagger-ui-init.js)

### Verifier Service Swagger

Các endpoint và mã phản hồi trong Swagger tích hợp.

| Phương thức | Đường dẫn | HTTP được khai báo |
| --- | --- | --- |
| POST | /verifier/v1/proof-request | 201 |
| GET | /verifier/v1/proof-request | 200 |
| POST | /verifier/v1/ask-question | 201 |
| POST | /verifier/v1/bill-submitted | 201 |
| GET | /verifier/v1/proof-request/{threadId}/presentation | 200, 404, 409, 503 |
| GET | /verifier/v1/proof-result | 200, 400, 410, 503 |
| GET | /verifier/v1/health | 200 |

[Nguồn chính thức](https://demo-client.bhutanndi.com/verifier/swagger) · [Tệp tham chiếu](https://demo-client.bhutanndi.com/verifier/swagger/swagger-ui-init.js)

### Webhook Swagger

Các endpoint và mã phản hồi trong Swagger tích hợp.

| Phương thức | Đường dẫn | HTTP được khai báo |
| --- | --- | --- |
| POST | /webhook/v1/subscribe | 202, 400, 408 |
| POST | /webhook/v1/unsubscribe | 200, 408 |
| POST | /webhook/v1/register | 201, 408, 409, 500 |
| PUT | /webhook/v1/{webhookId} | 200, 404, 500 |
| DELETE | /webhook/v1/{webhookId} | 200, 404, 500 |
| GET | /webhook/v1 | 200, 404, 500 |
| GET | /webhook/v1/health | 200 |

[Nguồn chính thức](https://demo-client.bhutanndi.com/webhook/swagger/) · [Tệp tham chiếu](https://demo-client.bhutanndi.com/webhook/swagger/swagger-ui-init.js)

### Bảng schema NDI Demo

Bảng công khai chứa tên schema, thuộc tính, khả năng thu hồi và liên kết tới registry.

| Schema | Cột Is Revocable | Định nghĩa |
| --- | --- | --- |
| Foundational ID | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/c7952a0a-e9b5-4a4b-a714-1e5d0a1ae076) |
| Permanent Address | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/e3b606d0-e477-4fc2-b5ab-0adc4bd75c54) |
| Work Permit | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/dbdd750c-72bf-4635-b541-44df92553316) |
| Student Permit | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/aa292394-13f4-44c7-94e9-b4c8f0d633c3) |
| Immigration Card | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/b6f5b945-81f8-47d3-84d4-eb8db3d9414a) |
| Dependent Permit | TRUE | [JSON Schema](https://dev-schema.ngotag.com/schemas/cbf31183-73d3-4a49-b24e-d61b7d6ad4e6) |

[Nguồn chính thức](https://docs.google.com/spreadsheets/d/1jLKahG_mTGIzr2MNm1hUka3GQ1vu3QOa2XdK5gv6Eio/edit) · [Tệp tham chiếu](https://docs.google.com/spreadsheets/d/1jLKahG_mTGIzr2MNm1hUka3GQ1vu3QOa2XdK5gv6Eio/export?format=csv)

### Sơ đồ Issue Credential (Google Drive)

Sơ đồ VC Issuance Flow đi cùng hướng dẫn cấp credential. Dùng để đối chiếu luồng tạo offer và nhận VC trên ví với mục Issue Credential.

[Nguồn chính thức](https://drive.google.com/file/d/1IvA_GWL50Nc26ZGjgaoU9X_14je6XhVP/view)

### Sơ đồ Proof Request (Google Drive)

Sơ đồ Proof Request Flow đi cùng hướng dẫn tạo proof request. Dùng để đối chiếu bước yêu cầu, chia sẻ trên ví và nhận kết quả với mục Proof Request.

[Nguồn chính thức](https://drive.google.com/file/d/1yn9Pf4vB4AA_OaV9oCTaBUZvy7zonXnK/view)

### JSON Schema: Academic Certificate

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Issuer Name, Student ID, Student Name, Title of Award, College Name, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/ff021513-94b1-407d-a0ee-bb829531df42)

### JSON Schema: Foundational ID

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Full Name, Date of Birth, Blood Type, Gender, Citizenship, ID Number, ID Type, Household Number, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/c7952a0a-e9b5-4a4b-a714-1e5d0a1ae076)

### JSON Schema: Bank Account

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Account Number, Account Type, BFSC, Opening Date, Status, Mode of Operation, Currency, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/1d02c6d1-93d0-400a-bae7-2b37191e3772)

### NKey và tài liệu NATS

Liên kết NKey trong tài liệu NDI hiện chuyển về mục Learn của NATS. Trang Authentication basics của NATS cung cấp tham chiếu về cơ chế xác thực, còn NDI cấp seed riêng cho mỗi client.

[Nguồn chính thức](https://docs.nats.io/using-nats/developer/connecting/nkey) · [Authentication basics](https://docs.nats.io/learn/security/authentication-basics)

### NATS JavaScript client

Thư viện JavaScript chính thức cho NATS, bao gồm kết nối, publish/subscribe và API services. Tài liệu NDI trỏ đến thư viện này từ mục NATS Responses.

[Nguồn chính thức](https://github.com/nats-io/nats.js)

### ngrok cho môi trường phát triển

Tài liệu của ngrok mô tả HTTPS ingress đến dịch vụ cục bộ. Hướng dẫn Webhook của NDI dùng phương thức này để nhận callback khi phát triển.

[Nguồn chính thức](https://ngrok.com/docs/what-is-ngrok/)

### JSON Schema: Student Permit

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Institution, Permit Number, Expiry Date, Issue Date, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/aa292394-13f4-44c7-94e9-b4c8f0d633c3)

### JSON Schema: Immigration Card

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Spouse CID, Card Number, Expiry Date, Issue Date, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/b6f5b945-81f8-47d3-84d4-eb8db3d9414a)

### JSON Schema: Dependent Permit

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Relationship, Permit Number, Expiry Date, Issue Date, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/cbf31183-73d3-4a49-b24e-d61b7d6ad4e6)

### JSON Schema: Work Permit

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, Job Category, Permit Number, Expiry Date, Issue Date, Worksite, Employer Name, Location Dzongkhag, Location Gewog, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/dbdd750c-72bf-4635-b541-44df92553316)

### JSON Schema: Permanent Address

Định nghĩa registry theo JSON Schema Draft 7. Các trường cấp VC bắt buộc gồm @context, issuer, issuanceDate, type, credentialSubject. Các trường được định nghĩa cho credentialSubject gồm id, House Number, Gewog, Village, Dzongkhag, Thram Number, revocation_id. Trường bắt buộc trong credentialSubject theo định nghĩa này là id.

[Nguồn chính thức](https://dev-schema.ngotag.com/schemas/e3b606d0-e477-4fc2-b5ab-0adc4bd75c54)
