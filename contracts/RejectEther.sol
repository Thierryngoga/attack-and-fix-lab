// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
/// @notice Test helper for a failed fee payout.
contract RejectEther {
    receive() external payable { revert("Reject payment"); }
}
