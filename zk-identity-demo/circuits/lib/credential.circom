pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/eddsaposeidon.circom";

// Kiểm tra quyền sở hữu và chữ ký của trường
template Credential(nAttrs) {
    signal input holderSecret;
    signal input revNonce;
    signal input attrs[nAttrs];
    signal input issuerAx;
    signal input issuerAy;
    signal input sigR8x;
    signal input sigR8y;
    signal input sigS;

    // holderId = Poseidon(holderSecret): chỉ người biết secret mới dùng được
    component id = Poseidon(1);
    id.inputs[0] <== holderSecret;

    // claim = Poseidon(holderId, revNonce, các thuộc tính)
    component claim = Poseidon(nAttrs + 2);
    claim.inputs[0] <== id.out;
    claim.inputs[1] <== revNonce;
    for (var i = 0; i < nAttrs; i++) {
        claim.inputs[i + 2] <== attrs[i];
    }

    // Chữ ký EdDSA của trường trên claim
    component sig = EdDSAPoseidonVerifier();
    sig.enabled <== 1;
    sig.Ax <== issuerAx;
    sig.Ay <== issuerAy;
    sig.R8x <== sigR8x;
    sig.R8y <== sigR8y;
    sig.S <== sigS;
    sig.M <== claim.out;
}
