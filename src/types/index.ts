/**
 * Types and interfaces for Agent Reputation Skill
 */

export interface ReputationScore {
  agentAddress: string;
  score: number; // 0-100
  successRate: number; // 0-100
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  totalVolumeUSDC: number;
  lastTransactionTime: number;
  trustLevel: TrustLevel;
  metadata: ReputationMetadata;
}

export interface ReputationMetadata {
  isActive: boolean;
  calculatedAt: number;
  feedbackCount: number;
  averageFeedbackRating: number;
  recentActivityDays: number;
}

export enum TrustLevel {
  HIGHLY_TRUSTED = "highly_trusted", // 85-100
  TRUSTED = "trusted", // 70-84
  MODERATE = "moderate", // 60-69
  LOW = "low", // 50-59
  RISKY = "risky", // < 50
}

export interface Transaction {
  id: string;
  from: string;
  to: string;
  amount: number; // in USDC (smallest unit)
  timestamp: number;
  status: TransactionStatus;
  x402TxHash: string;
}

export enum TransactionStatus {
  Pending = "pending",
  Confirmed = "confirmed",
  Failed = "failed",
  Disputed = "disputed",
}

export interface Feedback {
  transactionId: string;
  fromAgent: string;
  toAgent: string;
  rating: number; // 1-5 stars
  comment: string;
  submittedAt: number;
}

export interface ReputationRecord {
  agentAddress: string;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  totalVolumeUSDC: number;
  lastTransactionTime: number;
  reputationScore: number;
  isActive: boolean;
  transactionHistory: Transaction[];
  feedbackReceived: Feedback[];
}

export interface PaymentConfirmation {
  transactionHash: string;
  from: string;
  to: string;
  amount: number;
  timestamp: number;
  confirmed: boolean;
}

export interface X402Payment {
  payer: string;
  payTo: string;
  amount: number;
  transactionHash: string;
  network: string;
  timestamp: number;
}

export interface ReputationQueryResult {
  agent: ReputationScore;
  trustAssessment: TrustAssessment;
  recommendations: PaymentRecommendation;
}

export interface TrustAssessment {
  trustLevel: TrustLevel;
  riskScore: number; // 0-100 (higher = more risk)
  confidence: number; // 0-100 (confidence in the score)
  lastUpdated: number;
}

export interface PaymentRecommendation {
  recommendedStrategy: PaymentStrategy;
  reasoning: string;
  suggestedAmount: number;
  requiresEscrow: boolean;
  requiresInsurance: boolean;
}

export enum PaymentStrategy {
  DIRECT = "direct", // Direct payment OK
  ESCROW = "escrow", // Use escrow
  REJECT = "reject", // Too risky
  CONDITIONAL = "conditional", // Needs conditions
}

export interface SkillConfig {
  contractAddress: string;
  rpcUrl: string;
  facilitatorUrl: string;
  x402ApiEndpoint: string;
  chainId: number;
  privateKey: string;
}

export interface ScoreCalculationParams {
  successRateWeight: number; // 40
  recencyWeight: number; // 30
  feedbackWeight: number; // 20
  volumeWeight: number; // 10
  recentDays: number; // 30
}
