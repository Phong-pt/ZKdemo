# Ba sơ đồ định danh ZKP

[Mở PDF 3 trang](BA-SO-DO-ZKP.pdf)

## 1. Kiến trúc demo CCCD

```mermaid
flowchart TB
    subgraph OFF["Ngoài blockchain"]
        I["Issuer · Cơ quan cấp"]
        H["Holder · Công dân"]
        W["Ví mô phỏng bằng holder.js"]
        Z["SnarkJS · Tạo proof"]
        H --> W
        W -->|"ID gắn với ví"| I
        I -->|"Credential ký EdDSA"| W
        W -->|"Input riêng và yêu cầu công khai"| Z
    end
    subgraph ON["Ethereum"]
        G["IdentityGate.sol"]
        V["Groth16Verifier"]
        G -->|"A, B, C và 28 tín hiệu"| V
        V -->|"Kết quả kiểm tra"| G
    end
    A["Verifier · Ngân hàng"]
    I -->|"revoke"| G
    A -->|"setPolicy"| G
    G -->|"getRequest"| W
    Z -->|"Ví Holder gửi verify"| G
    G -->|"isVerified trả về true hoặc false"| A
```

## 2. Holder tạo ZK Proof ở đâu?

```mermaid
flowchart TD
    A["identity.circom"] --> B["Circom compiler"]
    B --> C["identity.r1cs"]
    B --> D["identity.wasm"]
    E["final.ptau"] --> F["Groth16 setup và đóng góp"]
    C --> F
    F --> G["identity.zkey"]
    G -->|"Xuất Solidity và deploy"| H["Groth16Verifier"]
    I["Credential và bí mật Holder"] --> J["holder.js"]
    K["getRequest từ IdentityGate"] --> J
    J --> L["input.json"]
    L --> M["snarkjs wtns calculate"]
    D --> M
    M --> N["witness.wtns"]
    N --> O["snarkjs groth16 prove"]
    G --> O
    O --> P["proof.json"]
    O --> Q["public.json"]
    P --> R["Xuất calldata"]
    Q --> R
    R -->|"Chỉ gửi A, B, C"| S["IdentityGate"]
    S -->|"Proof và tín hiệu dựng lại từ trạng thái và msg.sender"| H
    style O fill:#00756B,color:#fff
```

## 3. Polygon ID / Privado ID

Luồng tham chiếu cho credential có chữ ký và xác minh on-chain. Demo tự viết chưa tích hợp State Contract và validator Atomic Query chính thức.

```mermaid
flowchart TB
    subgraph I["Issuer Node"]
        A["DID và khóa ký"] --> B["Ký credential"]
        E["Claims Tree, Revocation Tree, Roots Tree"] --> D["Identity State"]
    end
    subgraph H["Identity Wallet"]
        F["Danh tính và khóa Holder"] --> K["Tạo proof Atomic Query"]
        G["Kho credential"] --> K
        J["Xử lý yêu cầu"] --> K
    end
    subgraph ETH["Blockchain"]
        N["State Contract"]
        O["Verifier Contract"] --> P["Atomic Query Validator"]
        P -->|"Xác minh proof"| Q["Groth16 Verifier"]
        P -->|"Kiểm tra trạng thái"| N
    end
    B -->|"Credential qua kênh bảo mật"| G
    D -->|"Cập nhật trạng thái khi cần"| N
    L["Ứng dụng Verifier"] -->|"Đặt yêu cầu"| O
    O -->|"Query"| J
    K -->|"Proof và tín hiệu công khai"| O
    O -->|"Kết quả"| L
```

Tham khảo [Smart Contracts](https://docs.privado.id/docs/smart-contracts/) và [ZKP Query Request](https://docs.privado.id/docs/verifier/on-chain-verification/set-zkp-request/).
