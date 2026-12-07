# Tài liệu chính thức cho ZK Identity

Xem thêm [Hyperledger Aries, ACA-Py và dữ liệu RAG](aries/README.md) cho lớp trao đổi credential và proof giữa các agent.

[Tài liệu tích hợp Bhutan NDI](bhutan-ndi/README.md) bao gồm Authentication, Issuer, Verifier, Webhook, NATS, schema và ví, kèm danh mục Swagger và liên kết tới corpus RAG.

## AnonCreds

- [Bản HTML đầy đủ](anoncreds/published/index.html) được tải từ [trang đặc tả chính thức](https://anoncreds.github.io/anoncreds-spec/). Trang công bố ghi trạng thái **v1.0 Draft**.
- [Mã nguồn đặc tả](anoncreds/source/README.md) là snapshot của repository tại [commit `051f1f9f0f55f4e56375499f2acb0186caae717d`](https://github.com/anoncreds/anoncreds-spec/tree/051f1f9f0f55f4e56375499f2acb0186caae717d). Snapshot gồm các chương Markdown, sơ đồ, ví dụ JSON, công cụ dựng tài liệu và giấy phép gốc.
- Luồng nghiệp vụ theo vai trò gồm [thiết lập schema và registry](anoncreds/source/spec/data_flow_setup.md), [cấp credential](anoncreds/source/spec/data_flow_issuance.md), [tạo yêu cầu trình chứng minh](anoncreds/source/spec/data_flow_presentation_create_request.md), [tạo presentation](anoncreds/source/spec/data_flow_presentation_create_presentation.md), [xác minh presentation](anoncreds/source/spec/data_flow_presentation_verify.md) và [thu hồi credential](anoncreds/source/spec/data_flow_revocation.md).
- [Biểu diễn AnonCreds dưới dạng W3C VC/VP](anoncreds/source/spec/w3c_representation.md), [ví dụ credential](anoncreds/source/data/W3CCredential.json), [ví dụ presentation](anoncreds/source/data/W3CPresentation.json) và [JSON-LD context](anoncreds/source/data/anoncreds-w3c-context.json).
- [Tài liệu mật mã AnonCreds (PDF)](anoncreds/source/spec/ursaAnonCreds.pdf) và [giấy phép đặc tả](anoncreds/source/1._Community_Specification_License-v1.md).
- [AnonCreds Rust](https://github.com/anoncreds/anoncreds-rs) là bản triển khai tham chiếu, có [Python wrapper](https://github.com/anoncreds/anoncreds-rs/tree/main/wrappers/python) cho luồng Issuer, Holder và Verifier.

## W3C

| Bản HTML trong dự án | Vai trò | Bản công bố chính thức |
| --- | --- | --- |
| [Verifiable Credentials Data Model 2.0](w3c/vc-data-model-2.0.html) | Mô hình dữ liệu cho credential và presentation | [Recommendation, 15/05/2025](https://www.w3.org/TR/2025/REC-vc-data-model-2.0-20250515/) |
| [DID Core 1.0](w3c/did-core-1.0.html) | Cú pháp DID, DID Document và verification methods | [Recommendation, 19/07/2022](https://www.w3.org/TR/2022/REC-did-core-20220719/) |
| [Verifiable Credential Data Integrity 1.0](w3c/vc-data-integrity-1.0.html) | Mô hình proof và quy trình tạo, xác minh proof | [Recommendation, 15/05/2025](https://www.w3.org/TR/2025/REC-vc-data-integrity-20250515/) |
| [Bitstring Status List 1.0](w3c/vc-bitstring-status-list-1.0.html) | Công bố và kiểm tra trạng thái thu hồi hoặc tạm đình chỉ VC | [Recommendation, 15/05/2025](https://www.w3.org/TR/2025/REC-vc-bitstring-status-list-20250515/) |
| [Data Integrity BBS Cryptosuites 1.0](w3c/vc-di-bbs-1.0.html) | Tiết lộ có chọn lọc và tạo proof hạn chế liên kết giữa các lần trình | [Candidate Recommendation Draft, 10/09/2026](https://www.w3.org/TR/2026/CRD-vc-di-bbs-20260910/) |

Ví dụ W3C trong AnonCreds dùng context `https://www.w3.org/2018/credentials/v1`. VC Data Model 2.0 quy định context `https://www.w3.org/ns/credentials/v2`. Khi tích hợp, cần kiểm tra định dạng VC/VP và loại proof mà issuer, holder và verifier cùng hỗ trợ.

Các tệp HTML giữ nguyên nội dung tải từ nguồn công bố. CSS, hình ảnh và liên kết trỏ ra ngoài có thể cần mở trang gốc để hiển thị đầy đủ.
