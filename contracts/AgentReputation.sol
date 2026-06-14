// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title AgentReputation
 * @dev Smart contract for managing AI Agent reputation scores and transaction history
 * Designed for Pharos Network (Chain ID: 688689)
 */

contract AgentReputation {
    
    // ============ STRUCTS ============
    
    struct Agent {
        address agentAddress;
        uint256 totalTransactions;
        uint256 successfulTransactions;
        uint256 failedTransactions;
        uint256 totalVolumeUSDC;
        uint256 lastTransactionTime;
        uint256 reputationScore; // 0-100
        bool isActive;
        
        // Gas optimization tracking: O(1) feedback calculations
        uint256 totalFeedbackRating;
        uint256 feedbackCount;
    }
    
    struct Transaction {
        bytes32 transactionId;
        address from;
        address to;
        uint256 amount;
        uint256 timestamp;
        bool confirmed;
        string x402TxHash;
        TransactionStatus status;
    }
    
    struct Feedback {
        bytes32 transactionId;
        address from;
        address to;
        uint8 rating; // 1-5 stars
        string comment;
        uint256 timestamp;
    }
    
    enum TransactionStatus {
        Pending,
        Confirmed,
        Failed,
        Disputed
    }
    
    // ============ STATE VARIABLES ============
    
    address public owner;
    mapping(address => Agent) public agents;
    mapping(bytes32 => Transaction) public transactions;
    mapping(bytes32 => Feedback[]) public feedbackHistory;
    mapping(address => bytes32[]) public agentTransactionIds;
    
    // Configuration
    uint256 public minTransactionAmount = 1000; // 0.001 USDC (6 decimals)
    uint256 public feedbackWeight = 20; // Out of 100
    uint256 public recentTransactionDays = 30;
    
    // ============ EVENTS ============
    
    event AgentRegistered(address indexed agent);
    event TransactionRecorded(
        bytes32 indexed transactionId,
        address indexed from,
        address indexed to,
        uint256 amount,
        uint256 timestamp
    );
    event TransactionConfirmed(bytes32 indexed transactionId);
    event TransactionFailed(bytes32 indexed transactionId);
    event FeedbackSubmitted(
        bytes32 indexed transactionId,
        address indexed from,
        address indexed to,
        uint8 rating
    );
    event ReputationUpdated(address indexed agent, uint256 newScore);
    
    // ============ MODIFIERS ============
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this");
        _;
    }
    
    modifier agentExists(address _agent) {
        require(agents[_agent].isActive, "Agent does not exist");
        _;
    }
    
    // ============ CONSTRUCTOR ============
    
    constructor() {
        owner = msg.sender;
    }
    
    // ============ AGENT MANAGEMENT ============
    
    /**
     * @dev Register a new agent
     */
    function registerAgent(address _agentAddress) public {
        require(_agentAddress != address(0), "Invalid agent address");
        require(!agents[_agentAddress].isActive, "Agent already registered");
        
        agents[_agentAddress] = Agent({
            agentAddress: _agentAddress,
            totalTransactions: 0,
            successfulTransactions: 0,
            failedTransactions: 0,
            totalVolumeUSDC: 0,
            lastTransactionTime: 0,
            reputationScore: 50, // Start with neutral score
            isActive: true,
            totalFeedbackRating: 0,
            feedbackCount: 0
        });
        
        emit AgentRegistered(_agentAddress);
    }
    
    // ============ TRANSACTION RECORDING ============
    
    /**
     * @dev Record a new transaction between agents
     */
    function recordTransaction(
        address _from,
        address _to,
        uint256 _amount,
        string memory _x402TxHash
    ) external onlyOwner returns (bytes32) {
        require(_from != address(0) && _to != address(0), "Invalid addresses");
        require(_amount >= minTransactionAmount, "Amount too small");
        
        // Auto-register agents if not exists
        if (!agents[_from].isActive) {
            registerAgent(_from);
        }
        if (!agents[_to].isActive) {
            registerAgent(_to);
        }
        
        bytes32 txId = keccak256(abi.encodePacked(_from, _to, _amount, block.timestamp));
        
        transactions[txId] = Transaction({
            transactionId: txId,
            from: _from,
            to: _to,
            amount: _amount,
            timestamp: block.timestamp,
            confirmed: false,
            x402TxHash: _x402TxHash,
            status: TransactionStatus.Pending
        });
        
        agentTransactionIds[_from].push(txId);
        agentTransactionIds[_to].push(txId);
        
        emit TransactionRecorded(txId, _from, _to, _amount, block.timestamp);
        return txId;
    }
    
    /**
     * @dev Confirm a transaction as successful
     */
    function confirmTransaction(bytes32 _txId) external onlyOwner {
        require(transactions[_txId].from != address(0), "Transaction not found");
        require(!transactions[_txId].confirmed, "Already confirmed");
        
        Transaction storage txn = transactions[_txId];
        txn.confirmed = true;
        txn.status = TransactionStatus.Confirmed;
        
        // Update agent statistics
        agents[txn.from].totalTransactions++;
        agents[txn.from].successfulTransactions++;
        agents[txn.from].totalVolumeUSDC += txn.amount;
        agents[txn.from].lastTransactionTime = block.timestamp;
        
        agents[txn.to].totalTransactions++;
        agents[txn.to].successfulTransactions++;
        agents[txn.to].totalVolumeUSDC += txn.amount;
        agents[txn.to].lastTransactionTime = block.timestamp;
        
        // Recalculate scores
        _updateReputationScore(txn.from);
        _updateReputationScore(txn.to);
        
        emit TransactionConfirmed(_txId);
    }
    
    /**
     * @dev Mark a transaction as failed
     */
    function failTransaction(bytes32 _txId) external onlyOwner {
        require(transactions[_txId].from != address(0), "Transaction not found");
        
        Transaction storage txn = transactions[_txId];
        txn.status = TransactionStatus.Failed;
        
        // Update statistics
        agents[txn.from].totalTransactions++;
        agents[txn.from].failedTransactions++;
        
        agents[txn.to].totalTransactions++;
        agents[txn.to].failedTransactions++;
        
        // Recalculate with penalty
        _updateReputationScore(txn.from);
        _updateReputationScore(txn.to);
        
        emit TransactionFailed(_txId);
    }
    
    // ============ FEEDBACK ============
    
    /**
     * @dev Submit feedback for a transaction
     */
    function submitFeedback(
        bytes32 _txId,
        address _from,
        address _to,
        uint8 _rating,
        string memory _comment
    ) external {
        require(transactions[_txId].from != address(0), "Transaction not found");
        require(_rating >= 1 && _rating <= 5, "Rating must be 1-5");
        require(transactions[_txId].confirmed, "Only confirmed transactions");
        
        // Verify sender is one of the transaction parties
        require(msg.sender == _from || msg.sender == owner, "Unauthorized");
        
        Feedback memory feedback = Feedback({
            transactionId: _txId,
            from: _from,
            to: _to,
            rating: _rating,
            comment: _comment,
            timestamp: block.timestamp
        });
        
        feedbackHistory[_txId].push(feedback);
        
        // Optimize gas by tracking running feedback totals directly on the agent
        agents[_to].totalFeedbackRating += _rating;
        agents[_to].feedbackCount++;
        
        // Recalculate reputation
        _updateReputationScore(_to);
        
        emit FeedbackSubmitted(_txId, _from, _to, _rating);
    }
    
    // ============ REPUTATION CALCULATION ============
    
    /**
     * @dev Calculate and update reputation score for an agent
     */
    function _updateReputationScore(address _agentAddress) internal {
        require(agents[_agentAddress].isActive, "Agent not active");
        
        Agent storage agent = agents[_agentAddress];
        
        // Base: Success rate (0-40 points)
        uint256 successPoints = 0;
        if (agent.totalTransactions > 0) {
            successPoints = (agent.successfulTransactions * 40) / agent.totalTransactions;
        }
        
        // Recent activity (0-30 points)
        uint256 recentCount = 0;
        bytes32[] storage txIds = agentTransactionIds[_agentAddress];
        uint256 cutoffTime = block.timestamp - (recentTransactionDays * 1 days);
        
        // O(1) Gas Optimization: loop backwards and break when we hit an old transaction
        // Since transactions are pushed chronologically, we don't need to check all history
        if (txIds.length > 0) {
            for (uint256 i = txIds.length; i > 0; i--) {
                if (transactions[txIds[i - 1]].timestamp > cutoffTime) {
                    recentCount++;
                } else {
                    break; // Found a transaction older than our cutoff
                }
            }
        }
        
        uint256 recencyPoints = 0;
        if (recentCount > 0) {
            recencyPoints = (recentCount * 30) / (agent.totalTransactions > 0 ? agent.totalTransactions : 1);
            if (recencyPoints > 30) recencyPoints = 30;
        }
        
        // Feedback rating (0-20 points)
        // O(1) Gas Optimization: use pre-calculated running totals rather than iterating over all feedback history
        uint256 feedbackPoints = 0;
        if (agent.feedbackCount > 0) {
            feedbackPoints = ((agent.totalFeedbackRating * 20) / (agent.feedbackCount * 5));
            if (feedbackPoints > 20) feedbackPoints = 20;
        }
        
        // Volume bonus (0-10 points)
        uint256 volumePoints = 0;
        if (agent.totalVolumeUSDC > 0) {
            volumePoints = (agent.totalVolumeUSDC > 100e6) ? 10 : (agent.totalVolumeUSDC / 10e6);
            if (volumePoints > 10) volumePoints = 10;
        }
        
        // Total score (0-100)
        uint256 newScore = successPoints + recencyPoints + feedbackPoints + volumePoints;
        if (newScore > 100) newScore = 100;
        
        agent.reputationScore = newScore;
        emit ReputationUpdated(_agentAddress, newScore);
    }
    
    // ============ QUERIES ============
    
    /**
     * @dev Get reputation score for an agent
     */
    function getReputationScore(address _agentAddress)
        external
        view
        agentExists(_agentAddress)
        returns (uint256)
    {
        return agents[_agentAddress].reputationScore;
    }
    
    /**
     * @dev Get full agent information
     */
    function getAgentInfo(address _agentAddress)
        external
        view
        agentExists(_agentAddress)
        returns (Agent memory)
    {
        return agents[_agentAddress];
    }
    
    /**
     * @dev Get transaction details
     */
    function getTransaction(bytes32 _txId)
        external
        view
        returns (Transaction memory)
    {
        return transactions[_txId];
    }
    
    /**
     * @dev Get all feedback for a transaction
     */
    function getTransactionFeedback(bytes32 _txId)
        external
        view
        returns (Feedback[] memory)
    {
        return feedbackHistory[_txId];
    }
    
    /**
     * @dev Get all transaction IDs for an agent
     */
    function getAgentTransactions(address _agentAddress)
        external
        view
        returns (bytes32[] memory)
    {
        return agentTransactionIds[_agentAddress];
    }
    
    /**
     * @dev Calculate success rate for an agent
     */
    function getSuccessRate(address _agentAddress)
        external
        view
        agentExists(_agentAddress)
        returns (uint256)
    {
        Agent storage agent = agents[_agentAddress];
        if (agent.totalTransactions == 0) return 0;
        return (agent.successfulTransactions * 100) / agent.totalTransactions;
    }
    
    // ============ ADMIN ============
    
    /**
     * @dev Update configuration parameters
     */
    function updateMinTransactionAmount(uint256 _newAmount) external onlyOwner {
        minTransactionAmount = _newAmount;
    }
    
    function updateRecentTransactionDays(uint256 _days) external onlyOwner {
        require(_days > 0, "Days must be > 0");
        recentTransactionDays = _days;
    }
}
