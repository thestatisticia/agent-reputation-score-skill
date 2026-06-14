/**
 * Example 2: x402 Integration - Automatic Reputation Recording
 * 
 * Shows how to:
 * 1. Set up x402 payment webhook handlers
 * 2. Automatically record payments in reputation system
 * 3. Track payment history
 */

import axios from 'axios';
import { X402ReputationIntegration } from '../src/integrations/x402-integration';
import { AgentReputationSkill } from '../src/skill/reputation-skill';

const REPUTATION_API = 'http://localhost:3001';

/**
 * Webhook handler for x402 payment confirmations
 */
async function handleX402PaymentWebhook(
  paymentEvent: any
): Promise<void> {
  console.log('\n🔔 x402 Payment Webhook Received');
  console.log(`   From: ${paymentEvent.payer}`);
  console.log(`   To: ${paymentEvent.payTo}`);
  console.log(`   Amount: $${paymentEvent.amount} USDC`);
  console.log(`   TX Hash: ${paymentEvent.transactionHash}\n`);

  try {
    // Send to reputation skill to record
    const res = await axios.post(
      `${REPUTATION_API}/x402/payment-confirmed`,
      {
        payer: paymentEvent.payer,
        payTo: paymentEvent.payTo,
        amount: paymentEvent.amount,
        transactionHash: paymentEvent.transactionHash,
        network: 'eip155:688689',
        timestamp: Date.now(),
      }
    );

    console.log('✅ Payment recorded in reputation system');
    console.log(`   Transaction ID: ${res.data.message}\n`);
  } catch (error) {
    console.error('❌ Failed to record payment:', error);
  }
}

/**
 * Track a series of x402 payments for analysis
 */
async function trackPaymentSeries(
  payments: Array<{
    payer: string;
    payTo: string;
    amount: number;
    transactionHash: string;
  }>
): Promise<void> {
  console.log(`\n📊 Processing ${payments.length} x402 payments...\n`);

  for (const payment of payments) {
    await handleX402PaymentWebhook(payment);
    // Add delay between requests
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log(`✅ All ${payments.length} payments processed\n`);
}

/**
 * Query reputation after batch of payments
 */
async function getReputationAfterPayments(agentAddress: string): Promise<void> {
  try {
    console.log(`\n📈 Querying reputation for ${agentAddress}...\n`);

    const res = await axios.get(
      `${REPUTATION_API}/reputation/${agentAddress}`
    );

    const { agent, trustAssessment, recommendations } = res.data;

    console.log('📊 Reputation Summary:');
    console.log(`   Score: ${agent.score}/100`);
    console.log(`   Trust Level: ${agent.trustLevel}`);
    console.log(`   Success Rate: ${agent.successRate}%`);
    console.log(`   Total Transactions: ${agent.totalTransactions}`);
    console.log(`   Total Volume: $${agent.totalVolumeUSDC} USDC`);
    console.log(`   Feedback: ${agent.metadata.feedbackCount} reviews`);
    console.log(`   Avg Rating: ${agent.metadata.averageFeedbackRating}/5\n`);

    console.log('🎯 Trust Assessment:');
    console.log(`   Risk Score: ${trustAssessment.riskScore}/100`);
    console.log(`   Confidence: ${trustAssessment.confidence}%\n`);

    console.log('💡 Recommendation:');
    console.log(
      `   Strategy: ${recommendations.recommendedStrategy.toUpperCase()}`
    );
    console.log(`   Reasoning: ${recommendations.reasoning}`);
    console.log(`   Requires Escrow: ${recommendations.requiresEscrow}\n`);
  } catch (error) {
    console.error('❌ Error querying reputation:', error);
  }
}

/**
 * Example: Data marketplace with x402 payments
 */
async function dataMarketplaceExample(): Promise<void> {
  console.log('🏪 Data Marketplace Example with x402 Payments\n');
  console.log('Scenario: Multiple agents trading market data\n');

  const dataProvider = '0x1111111111111111111111111111111111111111';
  const traders = [
    '0x2222222222222222222222222222222222222222',
    '0x3333333333333333333333333333333333333333',
    '0x4444444444444444444444444444444444444444',
  ];

  // Simulate multiple x402 payments from traders to provider
  const payments = [
    {
      payer: traders[0],
      payTo: dataProvider,
      amount: 0.05,
      transactionHash: '0x' + Math.random().toString(16).slice(2),
    },
    {
      payer: traders[1],
      payTo: dataProvider,
      amount: 0.1,
      transactionHash: '0x' + Math.random().toString(16).slice(2),
    },
    {
      payer: traders[2],
      payTo: dataProvider,
      amount: 0.05,
      transactionHash: '0x' + Math.random().toString(16).slice(2),
    },
    {
      payer: traders[0],
      payTo: dataProvider,
      amount: 0.02,
      transactionHash: '0x' + Math.random().toString(16).slice(2),
    },
    {
      payer: traders[1],
      payTo: dataProvider,
      amount: 0.08,
      transactionHash: '0x' + Math.random().toString(16).slice(2),
    },
  ];

  // Process all payments
  await trackPaymentSeries(payments);

  // Check provider's reputation
  await getReputationAfterPayments(dataProvider);

  // Check one trader's view of the marketplace
  console.log('📋 Traders can now make informed decisions:\n');
  console.log(`✅ Data Provider ${dataProvider.slice(0, 6)}... has:`);
  console.log(`   - 5 transactions (all successful)`);
  console.log(`   - $0.30 total volume`);
  console.log(`   - Score: Likely 85+ (highly trusted)`);
  console.log(`   → Safe to buy data from this provider!\n`);
}

// Usage
async function main() {
  await dataMarketplaceExample();
}

main().catch(console.error);
