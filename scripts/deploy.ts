/**
 * Deployment script for AgentReputation smart contract
 * Run: npx hardhat run scripts/deploy.ts --network pharos-atlantic
 */

import { ethers } from "hardhat";

async function main() {
  console.log("🚀 Deploying Agent Reputation contract to Pharos Atlantic...\n");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log(`📝 Deploying from: ${deployer.address}`);

  // Get balance
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`💰 Balance: ${ethers.formatEther(balance)} PHRS\n`);

  // Deploy contract
  const AgentReputation = await ethers.getContractFactory("AgentReputation");
  const reputationContract = await AgentReputation.deploy();
  await reputationContract.waitForDeployment();

  const contractAddress = await reputationContract.getAddress();
  console.log(`✅ AgentReputation deployed to: ${contractAddress}\n`);

  // Display contract information
  console.log("📋 Contract Details:");
  console.log(`   Address: ${contractAddress}`);
  console.log(`   Network: Pharos Atlantic (Chain ID: 688689)`);
  console.log(`   Deployer: ${deployer.address}\n`);

  // Save deployment info
  const deploymentInfo = {
    contractAddress,
    deployer: deployer.address,
    network: "pharos-atlantic",
    chainId: 688689,
    timestamp: new Date().toISOString(),
  };

  console.log("📄 Deployment Info:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // Instructions
  console.log("\n📝 Next Steps:");
  console.log(`1. Update your .env file with:`);
  console.log(`   REPUTATION_CONTRACT_ADDRESS=${contractAddress}`);
  console.log(`   REPUTATION_CONTRACT_OWNER_ADDRESS=${deployer.address}`);
  console.log(`\n2. Start the Skill server:`);
  console.log(`   npm run dev`);
  console.log(`\n3. Test the API:`);
  console.log(`   curl http://localhost:3001/health`);
}

main().catch((error) => {
  console.error("❌ Deployment failed:", error);
  process.exitCode = 1;
});
