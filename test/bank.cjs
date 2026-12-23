const assert = require("node:assert/strict");
const {ethers, network} = require("hardhat");
const eth = ethers.parseEther;
const fmt = ethers.formatEther;
const balance = async c => ethers.provider.getBalance(await c.getAddress());
const deploy = async (name, ...args) => {
  const c = await ethers.deployContract(name, args);
  await c.waitForDeployment();
  return c;
};
const mine = async tx => (await tx).wait();
async function rejected(fn, reason) {
  await assert.rejects(async () => {const tx=await fn(); await tx.wait();}, reason);
}
describe("3.2 Attack-and-fix lab (local Hardhat only)", function () {
  let owner, victim, outsider, collector;
  before(async () => {
    assert.equal(network.name, "hardhat");
    assert.equal((await ethers.provider.getNetwork()).chainId, 31337n);
    [owner,victim,outsider,collector] = await ethers.getSigners();
  });
  it("BEFORE: supplied attacker drains the vulnerable local bank", async () => {
    const bank = await deploy("VulnerableBank"), attacker = await deploy("Attacker", await bank.getAddress());
    await mine(bank.connect(victim).deposit({value:eth("8.9")}));
    const before = await balance(bank);
    const receipt = await mine(attacker.attack({value:eth("1")}));
    assert.equal(before,eth("8.9")); assert.equal(await balance(bank),0n);
    assert.equal(await balance(attacker),eth("9.9"));
    assert.equal(await bank.balances(victim.address),eth("8.811"));
    console.log("  BEFORE | bank initially:",fmt(before),"ETH; attacker deposit: 1.0 ETH");
    console.log("  BEFORE | bank after:",fmt(await balance(bank)),"ETH; attacker contract:",fmt(await balance(attacker)),"ETH");
    console.log("  BEFORE | victim ledger:",fmt(await bank.balances(victim.address)),"ETH; reentries:",String(await attacker.reentryCount()));
    console.log("  BEFORE | bank:",await bank.getAddress(),"attacker:",await attacker.getAddress());
    console.log("  BEFORE | tx:",receipt.hash,"block:",receipt.blockNumber,"status:",receipt.status);
  });
  it("AFTER: same attacker cannot drain corrected local bank", async () => {
    const bank = await deploy("FixedBank"), attacker = await deploy("Attacker", await bank.getAddress());
    await mine(bank.connect(victim).deposit({value:eth("8.9")}));
    const before = await balance(bank);
    await rejected(()=>attacker.attack({value:eth("1"),gasLimit:1000000}),/Transfer failed/);
    assert.equal(await balance(bank),before); assert.equal(await balance(attacker),0n);
    assert.equal(await bank.balances(victim.address),eth("8.811"));
    assert.equal(await bank.balances(await attacker.getAddress()),0n);
    assert.equal(await attacker.reentryCount(),0n);
    assert.equal(await bank.collectedFees(),eth("0.089"));
    console.log("  AFTER | bank before:",fmt(before),"ETH; bank after:",fmt(await balance(bank)),"ETH");
    console.log("  AFTER | attack reverted: Transfer failed; attacker contract:",fmt(await balance(attacker)),"ETH");
    console.log("  AFTER | victim ledger:",fmt(await bank.balances(victim.address)),"ETH; reentries:",String(await attacker.reentryCount()));
    console.log("  AFTER | bank:",await bank.getAddress(),"attacker:",await attacker.getAddress());
  });
  it("BEFORE: unauthorized account can replace collector and collect fees", async () => {
    const bank=await deploy("VulnerableBank");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await mine(bank.connect(outsider).setFeeCollector(collector.address));
    const b=await ethers.provider.getBalance(collector.address);
    await mine(bank.connect(outsider).collectFees());
    const gain=await ethers.provider.getBalance(collector.address)-b;
    assert.equal(gain,eth("0.1")); assert.equal(await bank.collectedFees(),0n);
    console.log("  BEFORE | unauthorized collector replacement succeeded; redirected fees:",fmt(gain),"ETH");
  });
  it("AFTER: non-owner cannot change collector or collect fees", async () => {
    const bank=await deploy("FixedBank");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await rejected(()=>bank.connect(outsider).setFeeCollector(collector.address),/Only owner/);
    await rejected(()=>bank.connect(outsider).collectFees(),/Only owner/);
    assert.equal(await bank.feeCollector(),owner.address);assert.equal(await bank.collectedFees(),eth("0.1"));
    console.log("  AFTER | both unauthorized calls reverted: Only owner; fees retained:",fmt(await bank.collectedFees()),"ETH");
  });
  it("AFTER: owner can set valid collector, collect exact fees, and preserve deposit liabilities", async () => {
    const bank=await deploy("FixedBank");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await rejected(()=>bank.setFeeCollector(ethers.ZeroAddress),/Invalid collector/);
    await mine(bank.setFeeCollector(collector.address));
    const b=await ethers.provider.getBalance(collector.address);
    await mine(bank.collectFees());
    assert.equal(await ethers.provider.getBalance(collector.address)-b,eth("0.1"));
    assert.equal(await bank.collectedFees(),0n); assert.equal(await balance(bank),eth("9.9"));
    assert.equal(await bank.balances(victim.address),eth("9.9"));
  });
  it("BEFORE: failed fee payment is ignored and fee accounting disappears", async () => {
    const bank=await deploy("VulnerableBank"), rejector=await deploy("RejectEther");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await mine(bank.setFeeCollector(await rejector.getAddress()));
    const receipt=await mine(bank.collectFees());
    assert.equal(receipt.status,1); assert.equal(await bank.collectedFees(),0n);
    assert.equal(await balance(bank),eth("10")); assert.equal(await balance(rejector),0n);
    console.log("  BEFORE | failed payout ignored; tx status:",receipt.status,"fees:",fmt(await bank.collectedFees()),"ETH; bank:",fmt(await balance(bank)),"ETH");
  });
  it("AFTER: failed fee payment reverts and restores the accrued fees", async () => {
    const bank=await deploy("FixedBank"), rejector=await deploy("RejectEther");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await mine(bank.setFeeCollector(await rejector.getAddress()));
    await rejected(()=>bank.collectFees(),/Fee transfer failed/);
    assert.equal(await bank.collectedFees(),eth("0.1"));assert.equal(await balance(bank),eth("10"));assert.equal(await balance(rejector),0n);
    console.log("  AFTER | failed payout reverted: Fee transfer failed; fees:",fmt(await bank.collectedFees()),"ETH; bank:",fmt(await balance(bank)),"ETH");
    await mine(bank.setFeeCollector(collector.address)); await mine(bank.collectFees());
    assert.equal(await bank.collectedFees(),0n);assert.equal(await balance(bank),eth("9.9"));
  });
  it("AFTER: ordinary withdrawal succeeds exactly once; fee remains collectible", async () => {
    const bank=await deploy("FixedBank");
    await mine(bank.connect(victim).deposit({value:eth("10")}));
    await mine(bank.connect(victim).withdraw());
    assert.equal(await bank.balances(victim.address),0n);
    assert.equal(await balance(bank),eth("0.1"));
    await rejected(()=>bank.connect(victim).withdraw(),/Nothing to withdraw/);
  });
  it("AFTER: zero deposit and empty fee collection are rejected", async () => {
    const bank=await deploy("FixedBank");
    await rejected(()=>bank.connect(victim).deposit(),/Zero deposit/);
    await rejected(()=>bank.collectFees(),/No fees/);
  });
});
