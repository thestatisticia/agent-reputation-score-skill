/**
 * Agent Reputation Skill - Main Entry Point & API Server
 * Provides REST API for agents to query and interact with the reputation system
 */

import express, { Request, Response } from "express";
import { config } from "dotenv";
import { AgentReputationSkill } from "./skill/reputation-skill";
import { X402ReputationIntegration } from "./integrations/x402-integration";
import { X402Payment } from "./types";

// Load environment variables
config();

// Initialize Skill
const skillConfig = {
  contractAddress: process.env.REPUTATION_CONTRACT_ADDRESS || "",
  rpcUrl: process.env.PHAROS_RPC_URL || "https://atlantic.dplabs-internal.com/",
  facilitatorUrl: process.env.FACILITATOR_URL || "",
  x402ApiEndpoint: process.env.X402_API_ENDPOINT || "",
  chainId: 688689,
  privateKey: process.env.SKILL_PRIVATE_KEY || "",
};

// Validate required env vars
if (!skillConfig.contractAddress || !skillConfig.privateKey) {
  console.error(
    "❌ Missing required environment variables: REPUTATION_CONTRACT_ADDRESS, SKILL_PRIVATE_KEY"
  );
  process.exit(1);
}

const reputationSkill = new AgentReputationSkill(skillConfig);
const x402Integration = new X402ReputationIntegration(reputationSkill);

// Create Express app
const app = express();
const port = parseInt(process.env.PORT || "3001", 10);

// Middleware
app.use(express.json());

// ============ HEALTH CHECK ============

app.get("/health", (req: Request, res: Response) => {
  res.json({
    status: "healthy",
    service: "Agent Reputation Skill",
    contract: skillConfig.contractAddress,
    network: "Pharos Atlantic (688689)",
    timestamp: new Date().toISOString(),
  });
});

// ============ REPUTATION QUERIES ============

/**
 * GET /reputation/:agentAddress
 * Get reputation score and assessment for an agent
 */
app.get("/reputation/:agentAddress", async (req: Request, res: Response) => {
  try {
    const { agentAddress } = req.params;

    if (!agentAddress.startsWith("0x")) {
      return res.status(400).json({ error: "Invalid agent address format" });
    }

    const result = await reputationSkill.getReputationScore(agentAddress);
    res.json(result);
  } catch (error) {
    console.error("Error fetching reputation:", error);
    res.status(500).json({ error: `Failed to fetch reputation: ${error}` });
  }
});

/**
 * GET /reputation/:agentAddress/score
 * Get just the score (0-100)
 */
app.get("/reputation/:agentAddress/score", async (req: Request, res: Response) => {
  try {
    const { agentAddress } = req.params;
    const result = await reputationSkill.getReputationScore(agentAddress);
    res.json({ score: result.agent.score, trustLevel: result.agent.trustLevel });
  } catch (error) {
    res.status(500).json({ error: `Failed to fetch score: ${error}` });
  }
});

/**
 * GET /reputation/:agentAddress/recommendation
 * Get payment strategy recommendation for an agent
 */
app.get(
  "/reputation/:agentAddress/recommendation",
  async (req: Request, res: Response) => {
    try {
      const { agentAddress } = req.params;
      const recommendation = await reputationSkill.getPaymentRecommendation(agentAddress);
      res.json(recommendation);
    } catch (error) {
      res.status(500).json({ error: `Failed to fetch recommendation: ${error}` });
    }
  }
);

// ============ TRANSACTION MANAGEMENT ============

/**
 * POST /transactions
 * Record a new transaction
 */
app.post("/transactions", async (req: Request, res: Response) => {
  try {
    const { from, to, amount, x402TxHash } = req.body;

    // Validate input
    if (!from || !to || !amount || !x402TxHash) {
      return res.status(400).json({
        error: "Missing required fields: from, to, amount, x402TxHash",
      });
    }

    const transactionId = await reputationSkill.recordTransaction(
      from,
      to,
      amount,
      x402TxHash
    );

    res.status(201).json({
      transactionId,
      message: "Transaction recorded successfully",
      from,
      to,
      amount,
    });
  } catch (error) {
    console.error("Error recording transaction:", error);
    res.status(500).json({ error: `Failed to record transaction: ${error}` });
  }
});

/**
 * GET /transactions/:agentAddress
 * Get transaction history for an agent
 */
app.get("/transactions/:agentAddress", async (req: Request, res: Response) => {
  try {
    const { agentAddress } = req.params;
    const transactions = await reputationSkill.getAgentTransactionHistory(
      agentAddress
    );
    res.json({ agentAddress, transactionCount: transactions.length, transactions });
  } catch (error) {
    res.status(500).json({ error: `Failed to fetch transactions: ${error}` });
  }
});

/**
 * POST /transactions/:transactionId/confirm
 * Confirm a transaction as successful
 */
app.post("/transactions/:transactionId/confirm", async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;
    await reputationSkill.confirmTransaction(transactionId);
    res.json({ message: "Transaction confirmed", transactionId });
  } catch (error) {
    res.status(500).json({ error: `Failed to confirm transaction: ${error}` });
  }
});

/**
 * POST /transactions/:transactionId/fail
 * Mark a transaction as failed
 */
app.post("/transactions/:transactionId/fail", async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;
    await reputationSkill.failTransaction(transactionId);
    res.json({ message: "Transaction marked as failed", transactionId });
  } catch (error) {
    res.status(500).json({ error: `Failed to mark transaction as failed: ${error}` });
  }
});

// ============ FEEDBACK ============

/**
 * POST /feedback
 * Submit feedback for a transaction
 */
app.post("/feedback", async (req: Request, res: Response) => {
  try {
    const { transactionId, from, to, rating, comment } = req.body;

    // Validate input
    if (!transactionId || !from || !to || rating === undefined) {
      return res.status(400).json({
        error: "Missing required fields: transactionId, from, to, rating",
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    await reputationSkill.submitFeedback(
      transactionId,
      from,
      to,
      rating,
      comment || ""
    );

    res.status(201).json({
      message: "Feedback submitted successfully",
      transactionId,
      rating,
    });
  } catch (error) {
    console.error("Error submitting feedback:", error);
    res.status(500).json({ error: `Failed to submit feedback: ${error}` });
  }
});

/**
 * GET /feedback/:agentAddress
 * Get feedback received by an agent
 */
app.get("/feedback/:agentAddress", async (req: Request, res: Response) => {
  try {
    const { agentAddress } = req.params;
    const feedback = await reputationSkill.getAgentFeedback(agentAddress);

    const avgRating =
      feedback.length > 0
        ? feedback.reduce((sum, fb) => sum + fb.rating, 0) / feedback.length
        : 0;

    res.json({
      agentAddress,
      feedbackCount: feedback.length,
      averageRating: Math.round(avgRating * 100) / 100,
      feedback,
    });
  } catch (error) {
    res.status(500).json({ error: `Failed to fetch feedback: ${error}` });
  }
});

// ============ x402 INTEGRATION ============

/**
 * POST /x402/payment-confirmed
 * Webhook for x402 payment confirmations
 */
app.post("/x402/payment-confirmed", async (req: Request, res: Response) => {
  try {
    const payment: X402Payment = req.body;
    await x402Integration.onPaymentConfirmed(payment);
    res.json({ message: "Payment processed", transactionHash: payment.transactionHash });
  } catch (error) {
    console.error("Error processing x402 payment:", error);
    res.status(500).json({ error: `Failed to process payment: ${error}` });
  }
});

/**
 * POST /x402/payment-failed
 * Webhook for x402 payment failures
 */
app.post("/x402/payment-failed", async (req: Request, res: Response) => {
  try {
    const { payment, reason } = req.body;
    await x402Integration.onPaymentFailed(payment, reason);
    res.json({ message: "Payment failure recorded", transactionHash: payment.transactionHash });
  } catch (error) {
    console.error("Error handling payment failure:", error);
    res.status(500).json({ error: `Failed to handle payment failure: ${error}` });
  }
});

/**
 * POST /x402/verify-and-record
 * Verify and record an x402 payment
 */
app.post("/x402/verify-and-record", async (req: Request, res: Response) => {
  try {
    const payment: X402Payment = req.body;
    const success = await x402Integration.verifyAndRecordPayment(payment);
    res.json({ success, transactionHash: payment.transactionHash });
  } catch (error) {
    console.error("Error verifying payment:", error);
    res.status(500).json({ error: `Failed to verify payment: ${error}` });
  }
});

// ============ ADMIN ============

/**
 * POST /admin/clear-cache
 * Clear internal caches (admin only)
 */
app.post("/admin/clear-cache", (req: Request, res: Response) => {
  // In production, add proper authentication
  try {
    reputationSkill.clearCaches();
    res.json({ message: "Caches cleared successfully" });
  } catch (error) {
    res.status(500).json({ error: `Failed to clear caches: ${error}` });
  }
});

// ============ START SERVER ============

app.listen(port, () => {
  console.log(`✅ Agent Reputation Skill started on port ${port}`);
  console.log(`📡 Network: Pharos Atlantic Testnet (Chain ID: 688689)`);
  console.log(`📋 Contract: ${skillConfig.contractAddress}`);
  console.log(`🔗 RPC: ${skillConfig.rpcUrl}`);
  console.log(`\nAPI Endpoints:`);
  console.log(`  GET  /health`);
  console.log(`  GET  /reputation/:agentAddress`);
  console.log(`  GET  /reputation/:agentAddress/score`);
  console.log(`  GET  /reputation/:agentAddress/recommendation`);
  console.log(`  GET  /transactions/:agentAddress`);
  console.log(`  GET  /feedback/:agentAddress`);
  console.log(`  POST /transactions`);
  console.log(`  POST /feedback`);
  console.log(`  POST /x402/payment-confirmed`);
});

export { reputationSkill, x402Integration };
