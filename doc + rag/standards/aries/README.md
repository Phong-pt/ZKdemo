# Hyperledger Aries cho ZKdemo

LF Decentralized Trust đã đưa dự án Hyperledger Aries vào lưu trữ. Các thành phần tiếp tục ở nhiều tổ chức. DIF lưu bộ Aries RFCs, còn OpenWallet Foundation duy trì ACA-Py, Credo TS, Bifold Wallet và VCX. [Trang dự án Aries](https://www.lfdecentralizedtrust.org/projects/aries) · [Báo cáo chuyển giao](https://lf-decentralized-trust.github.io/governance/project-updates/2025/2025-annual-Hyperledger-Aries/)

## Giao thức trao đổi credential

- [Chỉ mục Aries RFCs](aries-rfcs/index.md) liệt kê các RFC theo trạng thái. Bản lưu chứa hai nhóm `concepts` và `features` tại [commit `2794caac`](https://github.com/decentralized-identity/aries-rfcs/tree/2794caac7e0622353f7be65c83bec9c09456626f), kèm [giấy phép Apache 2.0](aries-rfcs/LICENSE). [Bản đọc trực tuyến của DIF](https://identity.foundation/aries-rfcs/latest/)
- Đọc [Aries Interop Profile 2.0](aries-rfcs/concepts/0302-aries-interop-profile/README.md), [RFC 0434 Out-of-Band](aries-rfcs/features/0434-outofband/README.md) và [RFC 0023 DID Exchange](aries-rfcs/features/0023-did-exchange/README.md) để hiểu cách mời và kết nối các agent.
- [RFC 0453 Issue Credential 2.0](aries-rfcs/features/0453-issue-credential-v2/README.md) mô tả luồng Issuer và Holder. [RFC 0454 Present Proof 2.0](aries-rfcs/features/0454-present-proof-v2/README.md) mô tả luồng Verifier yêu cầu proof và Holder trả presentation. Tên phiên bản 2.0 ở hai RFC này chỉ phiên bản của từng giao thức trao đổi. [DIF DIDComm Messaging 2.1](https://identity.foundation/didcomm-messaging/spec/v2.1/) mô tả lớp nhắn tin riêng.
- Xem [đặc tả AnonCreds](../anoncreds/published/index.html) và [mục lục W3C](../README.md#w3c) để xác định mô hình credential, cách tạo proof và cơ chế xác minh dùng trong từng định dạng.

## ACA-Py cho backend Python

Các chương dưới đây lấy từ [bản phát hành ACA-Py 1.6.3](https://github.com/openwallet-foundation/acapy/tree/d6104eabda18e6ccb5a32156c85ec4056db1b154). Bản lưu giữ [LICENSE](acapy/LICENSE) và [NOTICES](acapy/NOTICES).

| Nhu cầu | Tài liệu |
| --- | --- |
| Tích hợp backend làm controller | [Kiến trúc agent](acapy/docs/gettingStarted/ACA-PyAgentArchitecture.md) và [Admin API](acapy/docs/features/AdminAPI.md) |
| Kiểm tra khả năng tương tác giữa agent và ví | [AIP và RFC được ACA-Py hỗ trợ](acapy/docs/features/SupportedRFCs.md) |
| Phát hành và trình proof AnonCreds | [Issuing AnonCreds Credentials](acapy/docs/gettingStarted/IssuingAnonCredsCredentials.md), [Presenting AnonCreds Proofs](acapy/docs/gettingStarted/PresentingAnonCredsProofs.md) và [Proof Validation](acapy/docs/features/AnonCredsProofValidation.md) |
| Chọn registry và xử lý thu hồi | [AnonCreds Methods](acapy/docs/features/AnonCredsMethods.md) và [Credential Revocation](acapy/docs/gettingStarted/CredentialRevocation.md) |
| Chọn định dạng W3C VC | [W3C JSON-LD Credentials](acapy/docs/features/JsonLdCredentials.md), [W3C Data Integrity VCs](acapy/docs/features/W3cCredentials.md) và [AnonCreds W3C Compatibility](acapy/docs/design/AnonCredsW3CCompatibility.md) |

Controller gọi ACA-Py qua Admin API và nhận webhook khi trạng thái giao thức thay đổi. Khi thiết kế API cho ZKdemo, dùng bảng hỗ trợ của đúng bản agent để đối chiếu giao thức, loại attachment và định dạng credential mà phía đối tác cũng hỗ trợ.

## Dữ liệu RAG

[aries.rag.jsonl](../../aries.rag.jsonl) chứa văn bản Markdown chia theo mục và giữ nguyên các khối mã. Mỗi dòng là một đối tượng JSON với các trường tương thích corpus AnonCreds hiện có, gồm `id`, `text`, `section`, `source`, `source_sha256` và các trường ghi giấy phép. `source` trỏ đến commit và số dòng gốc. `local_path` tính từ thư mục `doc + rag`.

`collection` nhận `aries-rfcs` hoặc `acapy`. Với bản ghi RFC, `rfc_number` giữ bốn chữ số và `status` giữ trạng thái upstream. Khi truy xuất phục vụ triển khai, đối chiếu thêm tài liệu `SupportedRFCs` của bản ACA-Py đang chạy vì trạng thái của RFC và mức hỗ trợ của agent là hai thông tin độc lập. Liên kết trong Markdown nguồn có thể trỏ đến tệp ngoài phần tài liệu đã lưu. Dùng URL trong `source` để mở đầy đủ ngữ cảnh upstream.
