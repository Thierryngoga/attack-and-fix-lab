// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./vendor/ReentrancyGuard.sol";

/// @notice Corrected version of supplied teaching bank. Local network only.
contract FixedBank is ReentrancyGuard {
    address public immutable owner;
    address public feeCollector;
    uint256 public collectedFees;
    mapping(address => uint256) public balances;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event FeeCollectorChanged(address indexed previousCollector, address indexed newCollector);
    event FeesCollected(address indexed collector, uint256 amount);

    constructor() {
        owner = msg.sender;
        feeCollector = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    function deposit() external payable {
        require(msg.value > 0, "Zero deposit");
        uint256 fee = msg.value / 100;
        collectedFees += fee;
        balances[msg.sender] += msg.value - fee;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw() external nonReentrant {
        uint256 amount = balances[msg.sender]; // Checks
        require(amount > 0, "Nothing to withdraw");
        balances[msg.sender] = 0; // Effects first
        (bool ok, ) = msg.sender.call{value: amount}(""); // Interactions last
        require(ok, "Transfer failed");
        emit Withdrawn(msg.sender, amount);
    }

    function setFeeCollector(address newCollector) external onlyOwner {
        require(newCollector != address(0), "Invalid collector");
        emit FeeCollectorChanged(feeCollector, newCollector);
        feeCollector = newCollector;
    }

    function collectFees() external onlyOwner nonReentrant {
        uint256 amount = collectedFees;
        require(amount > 0, "No fees");
        address collector = feeCollector;
        collectedFees = 0;
        (bool ok, ) = collector.call{value: amount}("");
        require(ok, "Fee transfer failed");
        emit FeesCollected(collector, amount);
    }

    function bankBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
