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
