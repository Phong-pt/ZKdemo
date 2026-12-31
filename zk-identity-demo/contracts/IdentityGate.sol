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
    uint256[] private revoked;
    mapping(uint256 => bool) public isRevoked;
    event QuerySet(uint256 indexed version);
    event Revoked(uint256 indexed nonce, uint256 root);
    event Verified(address indexed holder, uint256 indexed version);

    uint256 public version = 1;         // tăng khi đổi điều kiện hoặc thu hồi
    mapping(address => uint256) private verifiedVersion;

    constructor(Groth16Verifier _verifier, address _policyAdmin, uint256 _issuerAx, uint256 _issuerAy) {
        require(address(_verifier).code.length > 0, "invalid verifier");
        verifier = _verifier;
        require(_policyAdmin != address(0) && _policyAdmin != msg.sender, "invalid policy admin");
        issuer = msg.sender;
        policyAdmin = _policyAdmin;
        issuerAx = _issuerAx;
        issuerAy = _issuerAy;
    }

    function setPolicy(uint256[8] calldata _index, uint256[8] calldata _op, uint256[8] calldata _value) external {
        require(msg.sender == policyAdmin, "only verifier");
        require(_op[0] != 0, "empty policy");
        for (uint256 i; i < 8; i++) {
            require(_index[i] < 5 && _op[i] <= 6 && _value[i] < 2**248, "invalid query");
            require(_op[i] < 3 || _index[i] == 0, "only age is ordered");
        }
        condIndex = _index;
        condOp = _op;
        condValue = _value;
        emit QuerySet(++version);
    }

    // Holder dựng đường dẫn Merkle từ các số hiệu đã thu hồi.
    function revoke(uint256 nonce, uint256 previousRoot, uint256 nextRoot) external {
        require(msg.sender == issuer, "only issuer");
        require(nonce > 0 && nonce < 512 && !isRevoked[nonce], "invalid nonce");
        require(previousRoot == revRoot && nextRoot != revRoot, "invalid root");
        revoked.push(nonce);
        isRevoked[nonce] = true;
        revRoot = nextRoot;
        version++;
        emit Revoked(nonce, nextRoot);
    }

    function getRequest(address holder) external view returns (uint256[28] memory, uint256[] memory) {
        return (signals(holder), revoked);
    }

    // Cùng thứ tự với public inputs trong identity.circom.
    function signals(address holder) private view returns (uint256[28] memory pub) {
        pub[0] = issuerAx;
        pub[1] = issuerAy;
        pub[2] = revRoot;
        pub[3] = uint256(uint160(holder));
        for (uint256 i = 0; i < 8; i++) {
            pub[4 + i] = condIndex[i];
            pub[12 + i] = condOp[i];
            pub[20 + i] = condValue[i];
        }
    }

    function verify(uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c) external {
        require(condOp[0] != 0, "no policy");
        require(verifier.verifyProof(a, b, c, signals(msg.sender)), "invalid proof");
        verifiedVersion[msg.sender] = version;
        emit Verified(msg.sender, version);
    }

    function isVerified(address user) external view returns (bool) {
        return verifiedVersion[user] == version;
    }
}
