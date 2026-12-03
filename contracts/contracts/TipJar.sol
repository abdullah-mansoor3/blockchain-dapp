// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title TipJar - creators register a name, fans tip them in ETH, creators withdraw their tips.
contract TipJar {
    struct Creator {
        string name;
        uint256 balance;
        bool registered;
    }

    uint256 public constant MAX_NAME_LENGTH = 32;
    uint256 public constant MAX_MESSAGE_LENGTH = 140;

    mapping(address => Creator) public creators;

    event CreatorRegistered(address indexed creator, string name);
    event CreatorRenamed(address indexed creator, string name);
    event Tipped(address indexed creator, address indexed fan, uint256 amount, string message);
    event Withdrawn(address indexed creator, uint256 amount);

    error AlreadyRegistered();
    error NotRegistered();
    error InvalidName();
    error MessageTooLong();
    error ZeroTip();
    error CannotTipYourself();
    error NothingToWithdraw();
    error TransferFailed();

    modifier onlyCreator() {
        if (!creators[msg.sender].registered) revert NotRegistered();
        _;
    }

    /// Anyone can register once as a creator.
    function register(string calldata name) external {
        if (creators[msg.sender].registered) revert AlreadyRegistered();
        _checkName(name);
        creators[msg.sender] = Creator(name, 0, true);
        emit CreatorRegistered(msg.sender, name);
    }

    /// A registered creator can change their display name.
    function rename(string calldata name) external onlyCreator {
        _checkName(name);
        creators[msg.sender].name = name;
        emit CreatorRenamed(msg.sender, name);
    }

    /// Anyone can tip a registered creator (not themselves) with a short message.
    function tip(address creator, string calldata message) external payable {
        if (!creators[creator].registered) revert NotRegistered();
        if (creator == msg.sender) revert CannotTipYourself();
        if (msg.value == 0) revert ZeroTip();
        if (bytes(message).length > MAX_MESSAGE_LENGTH) revert MessageTooLong();
        creators[creator].balance += msg.value;
        emit Tipped(creator, msg.sender, msg.value, message);
    }

    /// A creator withdraws their whole balance. Checks -> Effects -> Interactions.
    function withdraw() external onlyCreator {
        uint256 amount = creators[msg.sender].balance;
        if (amount == 0) revert NothingToWithdraw();
        creators[msg.sender].balance = 0; // effect BEFORE the interaction (re-entrancy safe)
        emit Withdrawn(msg.sender, amount);
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _checkName(string calldata name) private pure {
        uint256 len = bytes(name).length;
        if (len == 0 || len > MAX_NAME_LENGTH) revert InvalidName();
    }
}
