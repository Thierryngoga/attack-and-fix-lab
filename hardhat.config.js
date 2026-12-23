require("@nomicfoundation/hardhat-ethers");
const { subtask } = require("hardhat/config");
const { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } = require("hardhat/builtin-tasks/task-names");
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async ({ solcVersion }, hre, runSuper) => {
    // Use the compiler supplied by the pinned Hardhat dependency to avoid a download.
    if (solcVersion === "0.8.26") {
        const compilerPath = require.resolve("solc/soljson.js", {paths:[require.resolve("hardhat/package.json")]});
        const compiler = require(require.resolve("solc", {paths:[require.resolve("hardhat/package.json")]}));
        if (!compiler.version().startsWith("0.8.26+")) throw Error("Unexpected compiler version");
        return {compilerPath,isSolcJs:true,version:solcVersion,longVersion:compiler.version()};
    }
    return runSuper();
});
module.exports = {solidity:"0.8.26",defaultNetwork:"hardhat",networks:{hardhat:{chainId:31337}}};
