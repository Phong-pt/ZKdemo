pragma circom 2.1.6;

include "circomlib/circuits/bitify.circom";
include "lib/credential.circom";
include "lib/revocation.circom";
include "lib/query.circom";

// Chứng minh: "tôi có credential do bên cấp ký, chưa bị thu hồi, và thoả điều kiện"
template Identity(nConds, nLevels) {
    // CÔNG KHAI: contract biết
    signal input issuerAx;            // khoá công khai của bên cấp
    signal input issuerAy;
    signal input revRoot;             // gốc cây thu hồi
    signal input challenge;           // địa chỉ ví công dân
    signal input condIndex[nConds];   // điều kiện: thuộc tính thứ mấy
    signal input condOp[nConds];      //            phép so sánh nào
    signal input condValue[nConds];   //            so với giá trị nào

    // Đầu vào riêng của công dân
    signal input holderSecret;
    signal input revNonce;            // số hiệu credential
    signal input tuoi;
    signal input quoctich;           // hai chữ ASCII viết hoa, big-endian
    signal input tenHash;            // 31 byte đầu SHA-256 của tên UTF-8 NFC
    signal input cccd;               // số thập phân, hiển thị đủ 12 chữ số
    signal input sdt;                // 0 và 9 chữ số
    signal input sigR8x;              // chữ ký của bên cấp
    signal input sigR8y;
    signal input sigS;
    signal input siblings[nLevels];   // đường đi trong cây thu hồi
    signal input oldKey;
    signal input oldValue;
    signal input isOld0;

    // 1. Credential đúng là của tôi và do bên cấp ký
    component cred = Credential();
    cred.wallet <== challenge;
    cred.holderSecret <== holderSecret;
    cred.revNonce <== revNonce;
    cred.attrs <== [tuoi, quoctich, tenHash, cccd, sdt];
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

    // 3. Kiểm tra miền giá trị trước khi so sánh.
    component ageBits = Num2Bits(8);
    ageBits.in <== tuoi;
    signal ageOK <== LessEqThan(8)([tuoi, 150]);
    ageOK === 1;

    component countryBits = Num2Bits(16);
    countryBits.in <== quoctich;
    component letters[2];
    component lower[2];
    component upper[2];
    for (var k = 0; k < 2; k++) {
        letters[k] = Bits2Num(8);
        for (var l = 0; l < 8; l++) {
            letters[k].in[l] <== countryBits.out[8*k + l];
        }
        lower[k] = GreaterEqThan(8);
        upper[k] = LessEqThan(8);
        lower[k].in <== [letters[k].out, 65];
        upper[k].in <== [letters[k].out, 90];
        lower[k].out === 1;
        upper[k].out === 1;
    }

    component nameBits = Num2Bits(248);
    nameBits.in <== tenHash;
    component idBits = Num2Bits(40);
    idBits.in <== cccd;
    signal idOK <== LessThan(40)([cccd, 1000000000000]);
    idOK === 1;
    component phoneBits = Num2Bits(30);
    phoneBits.in <== sdt;
    signal phoneOK <== LessThan(30)([sdt, 1000000000]);
    phoneOK === 1;

    // 4. Thoả mọi điều kiện
    component cond[nConds];
    for (var j = 0; j < nConds; j++) {
        cond[j] = Condition();
        cond[j].attrs <== [tuoi, quoctich, tenHash, cccd, sdt];
        cond[j].index <== condIndex[j];
        cond[j].op <== condOp[j];
        cond[j].value <== condValue[j];
    }

}

// 5 thuộc tính, 8 điều kiện, cây thu hồi 10 tầng (demo cấp số hiệu 1–511, giữ tầng cuối trống)
component main {public [issuerAx, issuerAy, revRoot, challenge, condIndex, condOp, condValue]}
    = Identity(8, 10);
