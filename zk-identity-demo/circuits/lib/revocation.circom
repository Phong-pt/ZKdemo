pragma circom 2.1.6;

include "circomlib/circuits/smt/smtverifier.circom";

// Bên cấp giữ một cây Merkle thưa chứa số hiệu các credential ĐÃ THU HỒI.
// Công dân chứng minh số hiệu của mình KHÔNG nằm trong cây.
template NotRevoked(nLevels) {
    signal input root;
    signal input revNonce;
    signal input siblings[nLevels];
    signal input oldKey;     // lá đang nằm ở vị trí của revNonce (nếu có)
    signal input oldValue;
    signal input isOld0;     // 1 = vị trí đó trống

    // Không có khóa revNonce trong cây thu hồi của bên cấp.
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
