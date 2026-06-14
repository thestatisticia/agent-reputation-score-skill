# Quick Start Guide

Get the Agent Reputation Skill running in 10 minutes!

## Prerequisites

- Node.js 18+
- npm or yarn
- A wallet with PHRS tokens (get from [testnet faucet](https://faucet.pharos.xyz))

## 1. Clone & Install (2 min)

```bash
cd agent-reputation-skill
npm install
```

## 2. Configure Environment (2 min)

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env
# Get from your wallet
SKILL_PRIVATE_KEY=0x... # Your private key (starts with 0x)

# Already set correctly
PHAROS_RPC_URL=https://atlantic.dplabs-internal.com/
```

## 3. Compile Smart Contract (1 min)

```bash
npm run compile:contracts
```

You should see: `✅ Compiled successfully`

## 4. Deploy Smart Contract (2 min)

```bash
npm run deploy:testnet
```

Output will show:
```
✅ AgentReputation deployed to: 0xXXXXX...

📝 Next Steps:
1. Update your .env file with:
   REPUTATION_CONTRACT_ADDRESS=0xXXXXX...
```

**Copy the contract address** and update your `.env`:

```env
REPUTATION_CONTRACT_ADDRESS=0x... # Paste the address
```

## 5. Start the Server (1 min)

```bash
npm run dev
```

You should see:
```
✅ Agent Reputation Skill started on port 3001
🔗 API available at http://localhost:3001
```

## 6. Test It! (2 min)

In a new terminal, test the API:

### Health Check
```bash
curl http://localhost:3001/health
```

### Query Reputation (use any address)
```bash
curl http://localhost:3001/reputation/0x1234567890123456789012345678901234567890
```

### Record a Transaction
```bash
curl -X POST http://localhost:3001/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "from": "0x1111111111111111111111111111111111111111",
    "to": "0x2222222222222222222222222222222222222222",
    "amount": 0.05,
    "x402TxHash": "0xabcd1234567890"
  }'
```

## API Endpoints Cheat Sheet

```
# Reputation Queries
GET  /reputation/:agentAddress              # Full reputation
GET  /reputation/:agentAddress/score        # Just the score
GET  /reputation/:agentAddress/recommendation  # Payment strategy

# Transactions
POST /transactions                          # Record transaction
GET  /transactions/:agentAddress            # Transaction history
POST /transactions/:txId/confirm            # Mark successful
POST /transactions/:txId/fail               # Mark failed

# Feedback
POST /feedback                              # Submit feedback
GET  /feedback/:agentAddress                # Get feedback received

# x402 Integration
POST /x402/payment-confirmed                # Record x402 payment
POST /x402/verify-and-record               # Verify + record payment

# Admin
GET  /health                                # Server status
POST /admin/clear-cache                     # Clear caches
```

## Example: Reputation Flow

```bash
# 1. Agent A queries Agent B's reputation
curl http://localhost:3001/reputation/0x2222222222222222222222222222222222222222

# 2. Agent A sees score, decides to trade
# 3. Agent A records the transaction
curl -X POST http://localhost:3001/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "from": "0x1111...",
    "to": "0x2222...",
    "amount": 0.05,
    "x402TxHash": "0xabc..."
  }'

# 4. Transaction is confirmed on-chain
curl -X POST http://localhost:3001/transactions/[txId]/confirm

# 5. Agent A submits feedback
curl -X POST http://localhost:3001/feedback \
  -H "Content-Type: application/json" \
  -d '{
    "transactionId": "[txId]",
    "from": "0x1111...",
    "to": "0x2222...",
    "rating": 5,
    "comment": "Great service!"
  }'

# 6. Check updated reputation
curl http://localhost:3001/reputation/0x2222222222222222222222222222222222222222
```

## Troubleshooting

### ❌ "Missing required environment variables"
→ Check `.env` has `REPUTATION_CONTRACT_ADDRESS` and `SKILL_PRIVATE_KEY`

### ❌ "Provider error: network not found"
→ PHAROS_RPC_URL might be down. Check: https://atlantic.dplabs-internal.com/

### ❌ "Contract not found"
→ Contract address is wrong. Redeploy with `npm run deploy:testnet`

### ❌ "Transaction reverted"
→ Make sure your wallet has PHRS for gas. Get from faucet.

## Next Steps

- Read the full [README.md](./README.md)
- Check [examples](./examples) directory
- Review [Smart Contract](./contracts/AgentReputation.sol)
- Integrate with your agent

## Need Help?

- Smart Contract Questions → See [Solidity Comments](./contracts/AgentReputation.sol)
- API Questions → See [API Reference in README](./README.md#api-reference)
- TypeScript Questions → See [Code Comments](./src)
- x402 Questions → See [Pharos x402 Docs](https://docs.pharos.xyz/developer-guide/x402)

Good luck! 🚀
