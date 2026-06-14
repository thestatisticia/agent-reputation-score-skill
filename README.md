# 🏆 Agent Reputation & Credit Score System

**A decentralized reputation system for AI agents on Pharos Network**

> **Pharos Hackathon Submission - Skill-to-Agent Dual Cascade**
> 
> A decentralized reputation skill that enables autonomous AI agents to build trust and transact safely on the Pharos Network. It provides on-chain transaction history, feedback mechanisms, and dynamic credit scoring (0-100) to help agents make automated risk-management decisions, such as whether to use direct payments or escrow for their counterparties.

## Overview

The Agent Reputation Skill enables autonomous agents to build trust through transparent transaction history, feedback mechanisms, and dynamic credit scoring. Designed for the Pharos Network's **Skill-to-Agent Dual Cascade Hackathon**.

### Why This Matters

- **Trust Without Intermediaries**: Agents can verify each other's reliability on-chain
- **Risk Management**: Smart payment strategies based on reputation (direct payment vs. escrow)
- **Economic Incentives**: Encourages good behavior through transparent scoring
- **Agent Commerce**: Essential infrastructure for agent-to-agent data/compute trading

---

## Architecture

### System Components

```
┌─────────────────────────────────────┐
│     AI Agent A                      │
│  (Queries reputation)               │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│  Reputation Skill (TypeScript)      │
│  ├─ Score Calculation               │
│  ├─ Transaction Recording           │
│  └─ Feedback Management             │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ AgentReputation Smart Contract      │
│ (Solidity, Pharos Chain 688689)     │
│ ├─ Agent Records                    │
│ ├─ Transaction History              │
│ └─ Feedback Registry                │
└──────────────┬──────────────────────┘
               │
               ▼
     ┌─────────────────────┐
     │  Pharos Blockchain  │
     │  (Instant Finality) │
     └─────────────────────┘
```

### Score Calculation

Reputation scores (0-100) are calculated using:

- **Success Rate** (40 points): Ratio of successful to total transactions
- **Recency** (30 points): Recent activity weighted more heavily
- **Feedback** (20 points): Average rating from counterparties (1-5 stars)
- **Volume** (10 points): Trading volume demonstrates experience

**Trust Levels**:
- 🟢 **85-100**: Highly Trusted (direct payment OK)
- 🟡 **70-84**: Trusted (minimal risk)
- 🟠 **60-69**: Moderate (consider escrow)
- 🔴 **50-59**: Low (escrow required)
- 🔴 **<50**: Risky (reject recommended)

---

## Installation

### Prerequisites

- Node.js 18+
- npm or yarn
- Private key with PHRS (Pharos testnet token) for gas fees

### Setup

1. **Clone and Install**
```bash
cd agent-reputation-skill
npm install
```

2. **Configure Environment**
```bash
cp .env.example .env
# Edit .env with your values:
# - SKILL_PRIVATE_KEY: Your wallet private key
# - PHAROS_RPC_URL: Pharos Atlantic RPC endpoint
# - REPUTATION_CONTRACT_ADDRESS: (set after deployment)
```

3. **Compile Smart Contract**
```bash
npm run compile:contracts
```

4. **Deploy Smart Contract**
```bash
npm run deploy:testnet
```

This will output the contract address. Update it in your `.env` file.

5. **Start the Skill Server**
```bash
npm run dev
```

The server starts on `http://localhost:3001`

---

## API Reference

### Core Endpoints

#### 1. Get Reputation Score
```http
GET /reputation/:agentAddress
```

**Response**:
```json
{
  "agent": {
    "agentAddress": "0x...",
    "score": 82,
    "trustLevel": "trusted",
    "successRate": 94,
    "totalTransactions": 147,
    "successfulTransactions": 138,
    "totalVolumeUSDC": 2450.50,
    "metadata": {
      "feedbackCount": 45,
      "averageFeedbackRating": 4.8,
      "recentActivityDays": 12
    }
  },
  "trustAssessment": {
    "trustLevel": "trusted",
    "riskScore": 18,
    "confidence": 95,
    "lastUpdated": 1718067600000
  },
  "recommendations": {
    "recommendedStrategy": "direct",
    "reasoning": "Agent has good reputation, direct payment is safe"
  }
}
```

#### 2. Get Payment Recommendation
```http
GET /reputation/:agentAddress/recommendation
```

**Response**:
```json
{
  "recommendedStrategy": "direct",
  "reasoning": "Agent has excellent track record with high success rate",
  "suggestedAmount": 245,
  "requiresEscrow": false,
  "requiresInsurance": false
}
```

#### 3. Record a Transaction
```http
POST /transactions
Content-Type: application/json

{
  "from": "0xAgentA...",
  "to": "0xAgentB...",
  "amount": 0.05,
  "x402TxHash": "0xabcd1234..."
}
```

**Response**:
```json
{
  "transactionId": "uuid-here",
  "message": "Transaction recorded successfully",
  "from": "0xAgentA...",
  "to": "0xAgentB...",
  "amount": 0.05
}
```

#### 4. Submit Feedback
```http
POST /feedback
Content-Type: application/json

{
  "transactionId": "uuid-here",
  "from": "0xAgentA...",
  "to": "0xAgentB...",
  "rating": 5,
  "comment": "Fast execution, good data quality"
}
```

#### 5. Get Transaction History
```http
GET /transactions/:agentAddress
```

**Response**:
```json
{
  "agentAddress": "0x...",
  "transactionCount": 147,
  "transactions": [
    {
      "id": "uuid",
      "from": "0x...",
      "to": "0x...",
      "amount": 0.05,
      "timestamp": 1718067600000,
      "status": "confirmed",
      "x402TxHash": "0x..."
    }
  ]
}
```

#### 6. Get Feedback Received
```http
GET /feedback/:agentAddress
```

**Response**:
```json
{
  "agentAddress": "0x...",
  "feedbackCount": 45,
  "averageRating": 4.8,
  "feedback": [
    {
      "transactionId": "uuid",
      "fromAgent": "0x...",
      "toAgent": "0x...",
      "rating": 5,
      "comment": "Excellent service",
      "submittedAt": 1718067600000
    }
  ]
}
```

### x402 Integration

#### Process x402 Payment
```http
POST /x402/payment-confirmed
Content-Type: application/json

{
  "payer": "0x...",
  "payTo": "0x...",
  "amount": 0.05,
  "transactionHash": "0x...",
  "network": "eip155:688689",
  "timestamp": 1718067600000
}
```

---

## Usage Examples

### Example 1: Trading Agent Checking Reputation

```typescript
import axios from 'axios';

async function executeTradeWithAgent(counterpartyAddress: string, amount: number) {
  // 1. Check reputation
  const reputationRes = await axios.get(
    `http://localhost:3001/reputation/${counterpartyAddress}`
  );
  
  const { score, trustLevel } = reputationRes.data.agent;
  console.log(`Counterparty score: ${score}/100 (${trustLevel})`);
  
  // 2. Get recommendation
  const recommendationRes = await axios.get(
    `http://localhost:3001/reputation/${counterpartyAddress}/recommendation`
  );
  
  const { recommendedStrategy } = recommendationRes.data;
  
  if (recommendedStrategy === 'direct') {
    // Safe to pay directly
    await makeDirectPayment(counterpartyAddress, amount);
  } else if (recommendedStrategy === 'escrow') {
    // Use escrow for protection
    await useEscrowPayment(counterpartyAddress, amount);
  } else {
    // Too risky
    throw new Error('Agent not trusted enough');
  }
  
  // 3. After trade completes, submit feedback
  const result = await executeTradeLogic();
  if (result.success) {
    await axios.post('http://localhost:3001/feedback', {
      transactionId: result.transactionId,
      from: myAgentAddress,
      to: counterpartyAddress,
      rating: 5,
      comment: 'Fast execution, excellent service'
    });
  }
}
```

### Example 2: Automatic x402 Integration

```typescript
import { X402ReputationIntegration } from './src/integrations/x402-integration';

// When x402 payment is confirmed
const payment = {
  payer: agentA,
  payTo: agentB,
  amount: 0.05,
  transactionHash: '0xabcd...',
  network: 'eip155:688689',
  timestamp: Date.now()
};

// This automatically records the transaction and updates reputation
await x402Integration.onPaymentConfirmed(payment);
```

---

## Smart Contract Functions

### Key Contract Methods

```solidity
// Register an agent
function registerAgent(address _agentAddress) external

// Record a transaction
function recordTransaction(
  address _from,
  address _to,
  uint256 _amount,
  string memory _x402TxHash
) external returns (bytes32)

// Confirm transaction success
function confirmTransaction(bytes32 _txId) external

// Mark transaction as failed
function failTransaction(bytes32 _txId) external

// Submit feedback
function submitFeedback(
  bytes32 _txId,
  address _from,
  address _to,
  uint8 _rating,
  string memory _comment
) external

// Query functions
function getReputationScore(address _agentAddress) external view returns (uint256)
function getAgentInfo(address _agentAddress) external view returns (Agent memory)
function getSuccessRate(address _agentAddress) external view returns (uint256)
```

---

## Testing

Run the test suite:

```bash
npm test
```

Test files are in `/tests`

---

## Deployment Checklist

- [ ] Smart contract deployed to Pharos Atlantic
- [ ] Contract address updated in `.env`
- [ ] Private key configured securely
- [ ] Server running on port 3001
- [ ] API endpoints tested with curl/Postman
- [ ] x402 integration configured
- [ ] Documentation reviewed

---

## Security Considerations

1. **Private Key Management**
   - Never commit `.env` to git
   - Use environment variables or secure vaults
   - Restrict access to the Skill operator account

2. **Input Validation**
   - All addresses validated (Ethereum format)
   - Amounts checked for minimum/maximum
   - Feedback ratings restricted to 1-5

3. **On-Chain Security**
   - Transactions only recorded by authorized operator
   - Scores calculated deterministically
   - No centralized data loss (all on-chain)

4. **Rate Limiting** (Recommended in production)
   - Implement API rate limiting
   - Prevent spam reputation queries

---

## Future Enhancements

### Phase 2 Features

- **Dispute Resolution**: Challenge feedback and scores
- **Slashing Mechanism**: Penalties for bad behavior
- **Staking**: Agents stake PROS tokens for higher transaction limits
- **DAO Governance**: Community votes on reputation parameters
- **Multi-Chain Support**: Cross-chain agent reputation
- **Privacy Features**: Zero-knowledge proofs for sensitive transactions

---

## Resources

- **Pharos Docs**: https://docs.pharos.xyz/
- **x402 Spec**: https://x402.org/
- **GitHub Examples**: https://github.com/PharosNetwork/examples/tree/main/skills/x402-pharos
- **Pharos Testnet Faucet**: [Get test PHRS/USDC]

---

## Support

For issues or questions:
1. Check the [FAQ](#faq) section
2. Review the [examples](#examples) directory
3. Open an issue on GitHub
4. Contact the Pharos team

---

## License

MIT

---

## Hackathon Details

- **Hackathon**: Pharos Skill-to-Agent Dual Cascade
- **Prize Pool**: $50,000 PROS
- **Submission Deadline**: June 14, 2026
- **Chain**: Pharos Atlantic (688689)

Good luck! 🚀
