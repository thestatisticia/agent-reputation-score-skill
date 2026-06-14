import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import { config as dotenvConfig } from "dotenv";

dotenvConfig();

const privateKey = process.env.SKILL_PRIVATE_KEY || "0x" + "0".repeat(64);

const hardhatConfig: HardhatUserConfig = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    "pharos-atlantic": {
      url: process.env.PHAROS_RPC_URL || "https://atlantic.dplabs-internal.com/",
      accounts: [privateKey],
      chainId: 688689,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./tests",
    artifacts: "./artifacts",
  },
};

export default hardhatConfig;
