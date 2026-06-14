/**
 * Agent Reputation Skill - Core Implementation
 * Handles reputation queries, transaction recording, and score calculations
 */

import { ethers } from "ethers";
import { v4 as uuidv4 } from "uuid";
import {
  ReputationScore,
  Transaction,
  Feedback,
  TransactionStatus,
  TrustLevel,
  ReputationQueryResult,
  TrustAssessment,
  PaymentRecommendation,
  PaymentStrategy,
  SkillConfig,
  ScoreCalculationParams,
  ReputationMetadata,
} from "../types";

const ABI = [
  "function registerAgent(address _agentAddress) external",
  "function recordTransaction(address _from, address _to, uint256 _amount, string memory _x402TxHash) external returns (bytes32)",
  "function confirmTransaction(bytes32 _txId) external",
  "function failTransaction(bytes32 _txId) external",
  "function submitFeedback(bytes32 _txId, address _from, address _to, uint8 _rating, string memory _comment) external",
  "function getReputationScore(address _agentAddress) external view returns (uint256)",
  "function getAgentInfo(address _agentAddress) external view returns (tuple(address,uint256,uint256,uint256,uint256,uint256,uint256,bool))",
  "function getTransaction(bytes32 _txId) external view returns (tuple(bytes32,address,address,uint256,uint256,bool,string,uint8))",
  "function getTransactionFeedback(bytes32 _txId) external view returns (tuple(bytes32,address,address,uint8,string,uint256)[])",
  "function getAgentTransactions(address _agentAddress) external view returns (bytes32[])",
  "function getSuccessRate(address _agentAddress) external view returns (uint256)",
];

export class AgentReputationSkill {
  private contract: ethers.Contract;
  private provider: ethers.Provider;
  private signer: ethers.Signer;
  private config: SkillConfig;
  private scoreParams: ScoreCalculationParams;
  private transactionCache: Map<string, Transaction>;
  private reputationCache: Map<string, ReputationScore>;
  private cacheExpiry: number = 5 * 60 * 1000; // 5 minutes

  constructor(config: SkillConfig, scoreParams?: ScoreCalculationParams) {
    this.config = config;
    this.scoreParams = scoreParams || {
      successRateWeight: 40,
      recencyWeight: 30,
      feedbackWeight: 20,
      volumeWeight: 10,
      recentDays: 30,
    };
    this.transactionCache = new Map();
    this.reputationCache = new Map();

    // Initialize provider and signer
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
    this.signer = new ethers.Wallet(config.privateKey, this.provider);

    // Initialize contract
    this.contract = new ethers.Contract(
      config.contractAddress,
      ABI,
      this.signer
    );
  }

  /**
   * Get reputation score and detailed assessment for an agent
   */
  async getReputationScore(agentAddress: string): Promise<ReputationQueryResult> {
    try {
      // Check cache first
      const cached = this.reputationCache.get(agentAddress);
      if (cached && this.isCacheValid(cached)) {
        return this.buildQueryResult(cached);
      }

      // Fetch from smart contract
      const agentInfo = await this.contract.getAgentInfo(agentAddress);
      const score = agentInfo[6]; // reputationScore is 7th element
      const metadata = await this.fetchMetadata(agentAddress);

      const reputationScore: ReputationScore = {
        agentAddress,
        score: Number(score),
        successRate: this.calculateSuccessRate(agentInfo),
        totalTransactions: Number(agentInfo[1]),
        successfulTransactions: Number(agentInfo[2]),
        failedTransactions: Number(agentInfo[3]),
        totalVolumeUSDC: Number(agentInfo[4]) / 1e6, // Convert to USDC
        lastTransactionTime: Number(agentInfo[5]),
        trustLevel: this.getTrustLevel(Number(score)),
        metadata,
      };

      // Cache the result
      this.reputationCache.set(agentAddress, reputationScore);

      return this.buildQueryResult(reputationScore);
    } catch (error) {
      console.error(`Error fetching reputation for ${agentAddress}:`, error);
      throw new Error(`Failed to get reputation score: ${error}`);
    }
  }

  /**
   * Record a new transaction between agents
   */
  async recordTransaction(
    from: string,
    to: string,
    amount: number,
    x402TxHash: string
  ): Promise<string> {
    try {
      // Validate addresses
      if (!ethers.isAddress(from) || !ethers.isAddress(to)) {
        throw new Error("Invalid agent addresses");
      }

      // Convert amount to smallest unit (6 decimals for USDC)
      const amountInSmallestUnit = Math.round(amount * 1e6);

      // Call smart contract
      const tx = await this.contract.recordTransaction(
        from,
        to,
        amountInSmallestUnit,
        x402TxHash
      );

      const receipt = await tx.wait();
      console.log(`Transaction recorded: ${receipt?.hash}`);

      // Create local transaction record
      const transaction: Transaction = {
        id: uuidv4(),
        from,
        to,
        amount,
        timestamp: Date.now(),
        status: TransactionStatus.Pending,
        x402TxHash,
      };

      // Cache transaction
      this.transactionCache.set(transaction.id, transaction);

      // Clear reputation cache for both agents
      this.reputationCache.delete(from);
      this.reputationCache.delete(to);

      return transaction.id;
    } catch (error) {
      console.error("Error recording transaction:", error);
      throw new Error(`Failed to record transaction: ${error}`);
    }
  }

  /**
   * Confirm a transaction as successful
   */
  async confirmTransaction(transactionId: string): Promise<void> {
    try {
      const tx = await this.contract.confirmTransaction(transactionId);
      await tx.wait();

      // Update cache
      const transaction = this.transactionCache.get(transactionId);
      if (transaction) {
        transaction.status = TransactionStatus.Confirmed;
        this.reputationCache.delete(transaction.from);
        this.reputationCache.delete(transaction.to);
      }

      console.log(`Transaction confirmed: ${transactionId}`);
    } catch (error) {
      console.error("Error confirming transaction:", error);
      throw new Error(`Failed to confirm transaction: ${error}`);
    }
  }

  /**
   * Mark a transaction as failed
   */
  async failTransaction(transactionId: string): Promise<void> {
    try {
      const tx = await this.contract.failTransaction(transactionId);
      await tx.wait();

      // Update cache
      const transaction = this.transactionCache.get(transactionId);
      if (transaction) {
        transaction.status = TransactionStatus.Failed;
        this.reputationCache.delete(transaction.from);
        this.reputationCache.delete(transaction.to);
      }

      console.log(`Transaction marked as failed: ${transactionId}`);
    } catch (error) {
      console.error("Error failing transaction:", error);
      throw new Error(`Failed to mark transaction as failed: ${error}`);
    }
  }

  /**
   * Submit feedback for a transaction
   */
  async submitFeedback(
    transactionId: string,
    fromAgent: string,
    toAgent: string,
    rating: number,
    comment: string
  ): Promise<void> {
    try {
      if (rating < 1 || rating > 5) {
        throw new Error("Rating must be between 1 and 5");
      }

      const tx = await this.contract.submitFeedback(
        transactionId,
        fromAgent,
        toAgent,
        rating,
        comment
      );

      await tx.wait();

      // Clear reputation cache for the reviewed agent
      this.reputationCache.delete(toAgent);

      console.log(`Feedback submitted for ${toAgent}: ${rating} stars`);
    } catch (error) {
      console.error("Error submitting feedback:", error);
      throw new Error(`Failed to submit feedback: ${error}`);
    }
  }

  /**
   * Get all transactions for an agent
   */
  async getAgentTransactionHistory(agentAddress: string): Promise<Transaction[]> {
    try {
      const txIds = await this.contract.getAgentTransactions(agentAddress);
      const transactions: Transaction[] = [];

      for (const txId of txIds) {
        const txData = await this.contract.getTransaction(txId);
        transactions.push({
          id: txId,
          from: txData[1],
          to: txData[2],
          amount: Number(txData[3]) / 1e6,
          timestamp: Number(txData[4]),
          status: this.getTransactionStatus(Number(txData[7])),
          x402TxHash: txData[6],
        });
      }

      return transactions;
    } catch (error) {
      console.error("Error fetching transaction history:", error);
      throw new Error(`Failed to fetch transaction history: ${error}`);
    }
  }

  /**
   * Get feedback received by an agent
   */
  async getAgentFeedback(agentAddress: string): Promise<Feedback[]> {
    try {
      const txIds = await this.contract.getAgentTransactions(agentAddress);
      const feedback: Feedback[] = [];

      for (const txId of txIds) {
        const feedbacks = await this.contract.getTransactionFeedback(txId);
        for (const fb of feedbacks) {
          if (fb[2] === agentAddress) {
            feedback.push({
              transactionId: txId,
              fromAgent: fb[1],
              toAgent: fb[2],
              rating: Number(fb[3]),
              comment: fb[4],
              submittedAt: Number(fb[5]),
            });
          }
        }
      }

      return feedback;
    } catch (error) {
      console.error("Error fetching feedback:", error);
      throw new Error(`Failed to fetch feedback: ${error}`);
    }
  }

  /**
   * Determine payment strategy based on reputation
   */
  async getPaymentRecommendation(agentAddress: string): Promise<PaymentRecommendation> {
    const result = await this.getReputationScore(agentAddress);
    const trustLevel = result.trustAssessment.trustLevel;

    let strategy: PaymentStrategy;
    let reasoning: string;
    let requiresEscrow = false;
    let requiresInsurance = false;

    switch (trustLevel) {
      case TrustLevel.HIGHLY_TRUSTED:
        strategy = PaymentStrategy.DIRECT;
        reasoning = "Agent has excellent track record with high success rate and positive feedback";
        break;

      case TrustLevel.TRUSTED:
        strategy = PaymentStrategy.DIRECT;
        reasoning = "Agent has good reputation, direct payment is safe";
        break;

      case TrustLevel.MODERATE:
        strategy = PaymentStrategy.CONDITIONAL;
        reasoning =
          "Agent has moderate history, recommend caution for large amounts";
        requiresEscrow = true;
        break;

      case TrustLevel.LOW:
        strategy = PaymentStrategy.ESCROW;
        reasoning = "Agent has limited transaction history, use escrow protection";
        requiresEscrow = true;
        requiresInsurance = true;
        break;

      case TrustLevel.RISKY:
        strategy = PaymentStrategy.REJECT;
        reasoning =
          "Agent has poor reputation or high failure rate, transaction not recommended";
        requiresEscrow = true;
        requiresInsurance = true;
        break;
    }

    return {
      recommendedStrategy: strategy,
      reasoning,
      suggestedAmount: result.agent.totalVolumeUSDC > 0 
        ? Math.min(result.agent.totalVolumeUSDC * 0.1, 1000) 
        : 100,
      requiresEscrow,
      requiresInsurance,
    };
  }

  // ============ PRIVATE HELPERS ============

  private calculateSuccessRate(agentInfo: any): number {
    const total = Number(agentInfo[1]);
    const successful = Number(agentInfo[2]);
    if (total === 0) return 0;
    return Math.round((successful / total) * 100);
  }

  private getTrustLevel(score: number): TrustLevel {
    if (score >= 85) return TrustLevel.HIGHLY_TRUSTED;
    if (score >= 70) return TrustLevel.TRUSTED;
    if (score >= 60) return TrustLevel.MODERATE;
    if (score >= 50) return TrustLevel.LOW;
    return TrustLevel.RISKY;
  }

  private getTransactionStatus(statusCode: number): TransactionStatus {
    const statuses = [
      TransactionStatus.Pending,
      TransactionStatus.Confirmed,
      TransactionStatus.Failed,
      TransactionStatus.Disputed,
    ];
    return statuses[statusCode] || TransactionStatus.Pending;
  }

  private async fetchMetadata(agentAddress: string): Promise<ReputationMetadata> {
    try {
      const feedback = await this.getAgentFeedback(agentAddress);
      const transactions = await this.getAgentTransactionHistory(agentAddress);
      const agentInfo = await this.contract.getAgentInfo(agentAddress);

      const avgRating =
        feedback.length > 0
          ? feedback.reduce((sum, fb) => sum + fb.rating, 0) / feedback.length
          : 0;

      const recentCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const recentTransactions = transactions.filter(
        (tx) => tx.timestamp > recentCutoff
      ).length;

      return {
        isActive: agentInfo[7],
        calculatedAt: Date.now(),
        feedbackCount: feedback.length,
        averageFeedbackRating: Math.round(avgRating * 100) / 100,
        recentActivityDays: recentTransactions,
      };
    } catch (error) {
      console.warn("Error fetching metadata:", error);
      return {
        isActive: false,
        calculatedAt: Date.now(),
        feedbackCount: 0,
        averageFeedbackRating: 0,
        recentActivityDays: 0,
      };
    }
  }

  private isCacheValid(reputation: ReputationScore): boolean {
    const age = Date.now() - reputation.metadata.calculatedAt;
    return age < this.cacheExpiry;
  }

  private buildQueryResult(reputation: ReputationScore): ReputationQueryResult {
    const riskScore = 100 - reputation.score;
    const confidence = Math.min(
      reputation.metadata.feedbackCount * 20,
      100
    );

    const trustAssessment: TrustAssessment = {
      trustLevel: reputation.trustLevel,
      riskScore,
      confidence,
      lastUpdated: reputation.metadata.calculatedAt,
    };

    // We'll create a placeholder recommendation here
    // In real implementation, this would be computed
    const recommendations: PaymentRecommendation = {
      recommendedStrategy: PaymentStrategy.DIRECT,
      reasoning: "Default recommendation",
      suggestedAmount: 100,
      requiresEscrow: false,
      requiresInsurance: false,
    };

    return {
      agent: reputation,
      trustAssessment,
      recommendations,
    };
  }

  /**
   * Clear all caches
   */
  clearCaches(): void {
    this.transactionCache.clear();
    this.reputationCache.clear();
  }
}
