// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title NX Cred AnonCreds Verifiable Data Registry
/// @notice Lưu bốn loại object công khai của AnonCreds: Schema, Credential Definition,
/// Revocation Registry Definition và lịch sử Revocation Status List. Không chứa dữ liệu cá nhân,
/// credential, proof, link secret hay khóa riêng. Object đã đăng ký không bị sửa hay xóa. Status
/// list chỉ được thêm bản mới với timestamp tăng dần để Verifier tra được trạng thái tại một thời điểm.
contract CredentialRegistry {
    struct Schema {
        address publisher;
        uint64 registeredAt;
        uint64 blockNumber;
        bytes32 documentHash;
        string document;
    }

    struct CredentialDefinition {
        address publisher;
        uint64 registeredAt;
        uint64 blockNumber;
        bytes32 documentHash;
        string schemaId;
        string document;
    }

    struct RevocationRegistryDefinition {
        address publisher;
        uint64 registeredAt;
        uint64 blockNumber;
        bytes32 documentHash;
        string credDefId;
        string document;
    }

    struct StatusList {
        address publisher;
        uint64 timestamp;
        uint64 registeredAt;
        uint64 blockNumber;
        bytes32 documentHash;
        string document;
    }

    address public owner;
    mapping(address => bool) public isPublisher;

    mapping(bytes32 => Schema) private schemas;
    mapping(bytes32 => CredentialDefinition) private credentialDefinitions;
    mapping(bytes32 => RevocationRegistryDefinition) private revocationRegistryDefinitions;
    mapping(bytes32 => StatusList[]) private statusLists;

    string[] public schemaIds;
    string[] public credentialDefinitionIds;
    string[] public revocationRegistryDefinitionIds;

    event PublisherChanged(address indexed publisher, bool allowed);
    event SchemaRegistered(string id, address indexed publisher, bytes32 documentHash);
    event CredentialDefinitionRegistered(string id, string schemaId, address indexed publisher, bytes32 documentHash);
    event RevocationRegistryDefinitionRegistered(
        string id, string credDefId, address indexed publisher, bytes32 documentHash
    );
    event StatusListPublished(
        string revRegDefId, uint64 timestamp, uint256 index, address indexed publisher, bytes32 documentHash
    );

    error NotOwner();
    error NotPublisher();
    error EmptyValue();
    error AlreadyRegistered();
    error UnknownParent();
    error ParentOwnedByAnotherPublisher();
    error StaleTimestamp();

    constructor() {
        owner = msg.sender;
        isPublisher[msg.sender] = true;
        emit PublisherChanged(msg.sender, true);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyPublisher() {
        if (!isPublisher[msg.sender]) revert NotPublisher();
        _;
    }

    function setPublisher(address publisher, bool allowed) external onlyOwner {
        isPublisher[publisher] = allowed;
        emit PublisherChanged(publisher, allowed);
    }

    function registerSchema(string calldata id, string calldata document) external onlyPublisher {
        _requireText(id);
        _requireText(document);
        Schema storage entry = schemas[keccak256(bytes(id))];
        if (entry.publisher != address(0)) revert AlreadyRegistered();
        bytes32 hash = keccak256(bytes(document));
        schemas[keccak256(bytes(id))] = Schema(msg.sender, uint64(block.timestamp), uint64(block.number), hash, document);
        schemaIds.push(id);
        emit SchemaRegistered(id, msg.sender, hash);
    }

    function registerCredentialDefinition(string calldata id, string calldata schemaId, string calldata document)
        external
        onlyPublisher
    {
        _requireText(id);
        _requireText(document);
        if (schemas[keccak256(bytes(schemaId))].publisher == address(0)) revert UnknownParent();
        bytes32 key = keccak256(bytes(id));
        if (credentialDefinitions[key].publisher != address(0)) revert AlreadyRegistered();
        bytes32 hash = keccak256(bytes(document));
        credentialDefinitions[key] =
            CredentialDefinition(msg.sender, uint64(block.timestamp), uint64(block.number), hash, schemaId, document);
        credentialDefinitionIds.push(id);
        emit CredentialDefinitionRegistered(id, schemaId, msg.sender, hash);
    }

    function registerRevocationRegistryDefinition(
        string calldata id,
        string calldata credDefId,
        string calldata document
    ) external onlyPublisher {
        _requireText(id);
        _requireText(document);
        CredentialDefinition storage parent = credentialDefinitions[keccak256(bytes(credDefId))];
        if (parent.publisher == address(0)) revert UnknownParent();
        if (parent.publisher != msg.sender) revert ParentOwnedByAnotherPublisher();
        bytes32 key = keccak256(bytes(id));
        if (revocationRegistryDefinitions[key].publisher != address(0)) revert AlreadyRegistered();
        bytes32 hash = keccak256(bytes(document));
        revocationRegistryDefinitions[key] = RevocationRegistryDefinition(
            msg.sender, uint64(block.timestamp), uint64(block.number), hash, credDefId, document
        );
        revocationRegistryDefinitionIds.push(id);
        emit RevocationRegistryDefinitionRegistered(id, credDefId, msg.sender, hash);
    }

    /// @notice Thêm một Revocation Status List mới. Timestamp phải lớn hơn bản trước đó.
    function publishStatusList(string calldata revRegDefId, uint64 timestamp, string calldata document)
        external
        onlyPublisher
    {
        _requireText(document);
        bytes32 key = keccak256(bytes(revRegDefId));
        RevocationRegistryDefinition storage parent = revocationRegistryDefinitions[key];
        if (parent.publisher == address(0)) revert UnknownParent();
        if (parent.publisher != msg.sender) revert ParentOwnedByAnotherPublisher();
        StatusList[] storage history = statusLists[key];
        if (history.length != 0 && history[history.length - 1].timestamp >= timestamp) revert StaleTimestamp();
        bytes32 hash = keccak256(bytes(document));
        history.push(StatusList(msg.sender, timestamp, uint64(block.timestamp), uint64(block.number), hash, document));
        emit StatusListPublished(revRegDefId, timestamp, history.length - 1, msg.sender, hash);
    }

    function getSchema(string calldata id) external view returns (Schema memory) {
        return schemas[keccak256(bytes(id))];
    }

    function getCredentialDefinition(string calldata id) external view returns (CredentialDefinition memory) {
        return credentialDefinitions[keccak256(bytes(id))];
    }

    function getRevocationRegistryDefinition(string calldata id)
        external
        view
        returns (RevocationRegistryDefinition memory)
    {
        return revocationRegistryDefinitions[keccak256(bytes(id))];
    }

    function statusListCount(string calldata revRegDefId) external view returns (uint256) {
        return statusLists[keccak256(bytes(revRegDefId))].length;
    }

    function getStatusListByIndex(string calldata revRegDefId, uint256 index) external view returns (StatusList memory) {
        return statusLists[keccak256(bytes(revRegDefId))][index];
    }

    /// @notice Bản mới nhất. Publisher bằng address(0) nghĩa là chưa có bản nào.
    function latestStatusList(string calldata revRegDefId) external view returns (StatusList memory empty) {
        StatusList[] storage history = statusLists[keccak256(bytes(revRegDefId))];
        if (history.length == 0) return empty;
        return history[history.length - 1];
    }

    /// @notice Bản có timestamp lớn nhất nhưng không vượt quá `timestamp`, đúng ngữ nghĩa
    /// `non_revoked.to` của AnonCreds. Publisher bằng address(0) nghĩa là không có bản nào.
    function statusListAt(string calldata revRegDefId, uint64 timestamp) external view returns (StatusList memory empty) {
        StatusList[] storage history = statusLists[keccak256(bytes(revRegDefId))];
        uint256 low = 0;
        uint256 high = history.length;
        while (low < high) {
            uint256 mid = (low + high) / 2;
            if (history[mid].timestamp <= timestamp) low = mid + 1;
            else high = mid;
        }
        if (low == 0) return empty;
        return history[low - 1];
    }

    function schemaCount() external view returns (uint256) {
        return schemaIds.length;
    }

    function credentialDefinitionCount() external view returns (uint256) {
        return credentialDefinitionIds.length;
    }

    function revocationRegistryDefinitionCount() external view returns (uint256) {
        return revocationRegistryDefinitionIds.length;
    }

    function _requireText(string calldata value) private pure {
        if (bytes(value).length == 0) revert EmptyValue();
    }
}
