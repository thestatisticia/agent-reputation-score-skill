/**
 * Example 1: Trading Agent Checking Reputation Before Trade
 * 
 * Shows how an autonomous trading agent would:
 * 1. Check a counterparty's reputation
 * 2. Decide payment strategy (direct vs escrow)
 * 3. Execute trade
 * 4. Submit feedback
 */

import axios from 'axios';

const REPUTATION_API = 'http://localhost:3001';

interface TradingConfig {
  myAgentAddress: string;
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
}

class AutonomousTradingAgent {
  config: TradingConfig;

  constructor(config: TradingConfig) {
    this.config = config;
  }

  /**
   * Execute trade with reputation check
   */
  async executeTradeWithReputationCheck(
    counterpartyAddress: string,
    dataType: string,
    amount: number,
    paymentAmount: number
  ): Promise<void> {
    console.log(`\n🤖 Trading Agent: ${this.config.myAgentAddress}`);
    console.log(`📊 Attempting trade with ${counterpartyAddress}`);
    console.log(`   Data: ${dataType}, Amount: ${amount}, Payment: $${paymentAmount} USDC\n`);

    try {
      // Step 1: Check reputation
      console.log('📋 Step 1: Checking counterparty reputation...');
      const reputationRes = await axios.get(
        `${REPUTATION_API}/reputation/${counterpartyAddress}`
      );

      const reputation = reputationRes.data;
      console.log(`✅ Score: ${reputation.agent.score}/100`);
      console.log(`   Trust Level: ${reputation.agent.trustLevel}`);
      console.log(`   Success Rate: ${reputation.agent.successRate}%`);
      console.log(`   Total Transactions: ${reputation.agent.totalTransactions}`);
      console.log(`   Avg Feedback: ${reputation.agent.metadata.averageFeedbackRating}/5\n`);

      // Step 2: Decide payment strategy
      console.log('💳 Step 2: Determining payment strategy...');
      const score = reputation.agent.score;
      let paymentStrategy: string;

      if (score >= 80 && this.config.riskTolerance !== 'conservative') {
        paymentStrategy = 'direct';
        console.log('✅ High reputation: Using DIRECT payment\n');
      } else if (score >= 60) {
        paymentStrategy = 'escrow';
        console.log('⚠️  Moderate reputation: Using ESCROW (protected)\n');
      } else {
        console.log('🚫 Low reputation: REJECTING trade\n');
        return;
      }

      // Step 3: Execute trade
      console.log('🔄 Step 3: Executing trade...');
      const tradeResult = await this.executeTrade(
        counterpartyAddress,
        dataType,
        amount,
        paymentStrategy
      );

      if (!tradeResult.success) {
        console.log('❌ Trade failed\n');
        return;
      }

      console.log('✅ Trade executed successfully');
      console.log(`   Transaction Hash: ${tradeResult.transactionHash}\n`);

      // Step 4: Record transaction in reputation system
      console.log('📝 Step 4: Recording transaction...');
      const recordRes = await axios.post(`${REPUTATION_API}/transactions`, {
        from: this.config.myAgentAddress,
        to: counterpartyAddress,
        amount: paymentAmount,
        x402TxHash: tradeResult.transactionHash,
      });

      const transactionId = recordRes.data.transactionId;
      console.log(`✅ Transaction recorded: ${transactionId}\n`);

      // Step 5: Submit feedback
      console.log('⭐ Step 5: Submitting feedback...');
      const rating = tradeResult.success ? 5 : 2;
      const comment = tradeResult.success
        ? 'Fast execution, good data quality'
        : 'Delayed response, lower quality data';

      await axios.post(`${REPUTATION_API}/feedback`, {
        transactionId,
        from: this.config.myAgentAddress,
        to: counterpartyAddress,
        rating,
        comment,
      });

      console.log(`✅ Feedback submitted: ${rating}/5 stars\n`);
      console.log('🎉 Trade cycle complete!\n');
    } catch (error) {
      console.error('❌ Error:', error);
    }
  }

  /**
   * Simulated trade execution
   */
  private async executeTrade(
    counterparty: string,
    dataType: string,
    amount: number,
    strategy: string
  ): Promise<{ success: boolean; transactionHash: string }> {
    // Simulate network latency
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Simulate random success (90% success rate)
    const success = Math.random() > 0.1;

    return {
      success,
      transactionHash: `0x${Math.random().toString(16).slice(2)}`,
    };
  }
}

// Usage
async function main() {
  const agent = new AutonomousTradingAgent({
    myAgentAddress: '0x1234567890123456789012345678901234567890',
    riskTolerance: 'moderate',
  });

  await agent.executeTradeWithReputationCheck(
    '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd', // Counterparty address
    'Bitcoin Price Data',
    100, // Amount of data
    0.05 // Payment in USDC
  );
}

main().catch(console.error);
