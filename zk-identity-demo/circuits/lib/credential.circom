pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/eddsaposeidon.circom";

// Kiểm tra quyền sở hữu và chữ ký của bên cấp
template Credential() {
    signal input holderSecret;
    signal input revNonce;
    signal input wallet;
    signal input attrs[5];
    signal input issuerAx;
    signal input issuerAy;
    signal input sigR8x;
    signal input sigR8y;
    signal input sigS;

    // Công dân giữ bí mật và dùng chính ví gửi proof.
    signal id <== Poseidon(2)([holderSecret, wallet]);

    // Claim CCCD rút gọn. Schema 1, tuổi ở byte thấp của ô cuối.
    signal indexHash <== Poseidon(4)([1, id, attrs[2], attrs[3]]);
    signal valueHash <== Poseidon(4)([revNonce, 0, attrs[4], attrs[0] + 256 * attrs[1]]);
    signal claim <== Poseidon(2)([indexHash, valueHash]);

    // Chữ ký EdDSA của bên cấp trên claim
    component sig = EdDSAPoseidonVerifier();
    sig.enabled <== 1;
    sig.Ax <== issuerAx;
    sig.Ay <== issuerAy;
    sig.R8x <== sigR8x;
    sig.R8y <== sigR8y;
    sig.S <== sigS;
    sig.M <== claim;
}
