// SPDX-License-Identifier: GPL-3.0
pragma solidity >=0.8.0 <0.9.0;

import "./Verifier.sol";

contract IdentityGate {
    Groth16Verifier public immutable verifier;
    address public immutable issuer;
    address public immutable policyAdmin;
    uint256 public immutable issuerAx;
    uint256 public immutable issuerAy;
    uint256 public revRoot;             // gốc cây thu hồi

    uint256[8] private condIndex;
    uint256[8] private condOp;
    uint256[8] private condValue;
    bool public hasPolicy;

    uint256 public version = 1;         // tăng khi đổi điều kiện hoặc thu hồi
    mapping(address => uint256) private verifiedVersion;

    constructor(Groth16Verifier _verifier, address _policyAdmin, uint256 _issuerAx, uint256 _issuerAy, uint256 _revRoot) {
        verifier = _verifier;
        require(_policyAdmin != address(0) && _policyAdmin != msg.sender, "invalid policy admin");
        issuer = msg.sender;
        policyAdmin = _policyAdmin;
        issuerAx = _issuerAx;
        issuerAy = _issuerAy;
        revRoot = _revRoot;
    }

    function setPolicy(uint256[8] calldata _index, uint256[8] calldata _op, uint256[8] calldata _value) external {
        require(msg.sender == policyAdmin, "only verifier");
        condIndex = _index;
        condOp = _op;
        condValue = _value;
        hasPolicy = true;
        version++;
    }

    function setRevocationRoot(uint256 _revRoot) external {
        require(msg.sender == issuer, "only issuer");
        revRoot = _revRoot;
        version++;
    }

    function getPolicy() external view returns (uint256[8] memory, uint256[8] memory, uint256[8] memory) {
        return (condIndex, condOp, condValue);
    }

    function verify(uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c) external {
        require(hasPolicy, "no policy");
        // Contract tự dựng public input, đúng thứ tự khai báo trong mạch
        uint256[28] memory pub;
        pub[0] = issuerAx;
        pub[1] = issuerAy;
        pub[2] = revRoot;
        pub[3] = uint256(uint160(msg.sender));
        for (uint256 i = 0; i < 8; i++) {
            pub[4 + i] = condIndex[i];
            pub[12 + i] = condOp[i];
            pub[20 + i] = condValue[i];
        }
        require(verifier.verifyProof(a, b, c, pub), "invalid proof");
        verifiedVersion[msg.sender] = version;
    }

    function isVerified(address user) external view returns (bool) {
        return verifiedVersion[user] == version;
    }
}
