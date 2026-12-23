# 3.2 Attack-and-fix lab
**Thierry Ngoga | BTI-20260389 | ITLBT801**

**Local network only.** The two original lecturer-supplied contracts are deliberately vulnerable and must never be deployed on a public network or used with real funds. This project has no public-network configuration or deployment scripts.

## Reproduce the measured results

Install a supported Node.js LTS release (20 or 22) and npm. Extract this project, open its root in VS Code and run:

```sh
npm ci
npm test
```

Windows PowerShell users with script execution disabled can use `npm.cmd ci` and `npm.cmd test`. No wallet, faucet ETH or keys are needed. Hardhat 2.26.3 uses its bundled Solidity 0.8.26 compiler, compatible with the supplied ^0.8.24 pragma. The test suite verifies chain ID 31337 and runs only on the ephemeral in-process chain. All ETH is simulated.

## Files

- `contracts/VulnerableBank.sol` and `contracts/Attacker.sol`: unchanged facilitator-supplied originals.
- `contracts/FixedBank.sol`: CEI, OpenZeppelin ReentrancyGuard, owner-only fee management, checked fee payout, events and invalid collector guard.
- `contracts/RejectEther.sol`: test fixture refusing ETH transfers.
- `contracts/vendor/ReentrancyGuard.sol`: unmodified OpenZeppelin Contracts 5.0.2 distribution, MIT.
- `test/bank.cjs`: nine automated test cases.
- `evidence/test-output.txt`: actual local Hardhat output from the completed run.
- `evidence/explanation.txt`: 300-word lab explanation.

## Measured outcomes

- Vulnerable bank: 8.9 ETH initial balance, 1 ETH attacker deposit, 0 ETH remaining after attack; the attacker contract held 9.9 simulated ETH. Victim ledger remained 8.811 ETH.
- Fixed bank: identical attempt reverted, bank retained 8.9 ETH and attacker contract held 0 ETH.
- Unauthorized fee redirection succeeded before the fix and was rejected after it.
- Unchecked failed fee payment erased the 0.1 ETH fee accounting before the fix; after the fix the transaction reverted and 0.1 ETH remained accounted for.
- Nine tests passed, including normal withdrawals and fee collection.

The original compiler warning is expected because the source intentionally ignores the low-level fee call return value. The corrected contract is a teaching example, not a production audit.

## Submission

Create a **private** GitHub repository named `attack-and-fix-lab` (grant the facilitator access if needed). Upload the extracted project contents, excluding any locally generated node_modules, artifacts or cache. Copy the actual repository URL to the assignment's online text field and upload the PDF report separately. No GitHub repository has been created by this package.

## References

Solidity security considerations: https://docs.soliditylang.org/en/v0.8.30/security-considerations.html
OpenZeppelin ReentrancyGuard: https://docs.openzeppelin.com/contracts/5.x/api/utils#ReentrancyGuard
OpenZeppelin 5.0.2 source: https://github.com/OpenZeppelin/openzeppelin-contracts/blob/v5.0.2/contracts/utils/ReentrancyGuard.sol
