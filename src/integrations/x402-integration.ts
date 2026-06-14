/**
 * x402 Payment Integration
 * Automatically records transactions when x402 payments are confirmed
 */

import { AgentReputationSkill } from "../skill/reputation-skill";
import { X402Payment } from "../types";

export class X402ReputationIntegration {
  private reputationSkill: AgentReputationSkill;
  private paymentListeners: Map<string, (payment: X402Payment) => Promise<void>>;

  constructor(reputationSkill: AgentReputationSkill) {
    this.reputationSkill = reputationSkill;
    this.paymentListeners = new Map();
  }

  /**
   * Handle x402 payment confirmation
   * Called when a payment has been verified and settled on-chain
   */
  async onPaymentConfirmed(payment: X402Payment): Promise<void> {
    try {
      console.log(`[x402 Integration] Payment confirmed: ${payment.transactionHash}`);

      // Validate payment structure
      if (!this.isValidPayment(payment)) {
        throw new Error("Invalid payment structure");
      }

      // Record transaction in reputation system
      const transactionId = await this.reputationSkill.recordTransaction(
        payment.payer,
        payment.payTo,
        payment.amount,
        payment.transactionHash
      );

      console.log(
        `[x402 Integration] Transaction recorded: ${transactionId} for payment ${payment.transactionHash}`
      );

      // Auto-confirm transaction after a delay to ensure blockchain finality
      await this.confirmTransactionAfterDelay(transactionId, 2000); // 2 second delay

      // Emit event for listeners
      await this.emitPaymentEvent("confirmed", payment);
    } catch (error) {
      console.error("[x402 Integration] Error handling payment:", error);
      await this.emitPaymentEvent("failed", payment);
    }
  }

  /**
   * Handle x402 payment failure
   * Called when a payment transaction fails
   */
  async onPaymentFailed(payment: X402Payment, reason: string): Promise<void> {
    try {
      console.log(
        `[x402 Integration] Payment failed: ${payment.transactionHash} - ${reason}`
      );

      // Note: We don't immediately record failed payments as failed transactions
      // Instead, we wait for blockchain confirmation or explicit failure signal
      // This prevents false negatives from network hiccups

      await this.emitPaymentEvent("failed", payment);
    } catch (error) {
      console.error("[x402 Integration] Error handling payment failure:", error);
    }
  }

  /**
   * Verify x402 payment and record if valid
   * Can be called by external verification services
   */
  async verifyAndRecordPayment(payment: X402Payment): Promise<boolean> {
    try {
      // Validate payment format
      if (!this.isValidPayment(payment)) {
        console.warn("Invalid payment format:", payment);
        return false;
      }

      // Validate addresses
      if (!this.isValidAddress(payment.payer) || !this.isValidAddress(payment.payTo)) {
        console.warn("Invalid addresses in payment:", payment);
        return false;
      }

      // Validate amount
      if (payment.amount <= 0) {
        console.warn("Invalid payment amount:", payment.amount);
        return false;
      }

      // Validate network
      if (payment.network !== "eip155:688689") {
        console.warn("Unsupported network:", payment.network);
        return false;
      }

      // All checks passed
      await this.onPaymentConfirmed(payment);
      return true;
    } catch (error) {
      console.error("Error verifying payment:", error);
      return false;
    }
  }

  /**
   * Register a payment event listener
   * Useful for external systems to react to payment events
   */
  registerPaymentListener(
    eventName: string,
    handler: (payment: X402Payment) => Promise<void>
  ): void {
    this.paymentListeners.set(eventName, handler);
  }

  /**
   * Create x402 payment headers for responses
   * Can be used by servers to inform clients about payment requirements
   */
  createPaymentRequiredHeader(
    price: number,
    asset: string = "USDC",
    network: string = "eip155:688689",
    payTo: string
  ): string {
    const paymentRequired = {
      scheme: "exact",
      price: price.toString(),
      asset,
      network,
      payTo,
    };

    return Buffer.from(JSON.stringify(paymentRequired)).toString("base64");
  }

  /**
   * Parse x402 payment response header
   * Extracts transaction information from response headers
   */
  parsePaymentResponseHeader(header: string): Partial<X402Payment> {
    try {
      const decoded = Buffer.from(header, "base64").toString("utf-8");
      const data = JSON.parse(decoded);

      return {
        transactionHash: data.transaction_hash || data.txHash,
        timestamp: data.timestamp || Date.now(),
      };
    } catch (error) {
      console.error("Error parsing payment response header:", error);
      return {};
    }
  }

  /**
   * Batch process multiple x402 payments
   * Useful for processing historical payments
   */
  async batchProcessPayments(payments: X402Payment[]): Promise<void> {
    console.log(`[x402 Integration] Processing ${payments.length} payments in batch`);

    for (const payment of payments) {
      try {
        await this.onPaymentConfirmed(payment);
      } catch (error) {
        console.error(
          `Error processing payment ${payment.transactionHash}:`,
          error
        );
      }
    }

    console.log("[x402 Integration] Batch processing complete");
  }

  // ============ PRIVATE HELPERS ============

  private isValidPayment(payment: X402Payment): boolean {
    return (
      payment &&
      typeof payment === "object" &&
      payment.payer &&
      payment.payTo &&
      payment.amount &&
      payment.transactionHash &&
      payment.network &&
      payment.timestamp
    );
  }

  private isValidAddress(address: string): boolean {
    // Simple Ethereum address validation
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  private async confirmTransactionAfterDelay(
    transactionId: string,
    delayMs: number
  ): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(async () => {
        try {
          await this.reputationSkill.confirmTransaction(transactionId);
          resolve();
        } catch (error) {
          console.error("Error confirming transaction:", error);
          resolve(); // Don't throw, let it continue
        }
      }, delayMs);
    });
  }

  private async emitPaymentEvent(
    eventName: string,
    payment: X402Payment
  ): Promise<void> {
    const listener = this.paymentListeners.get(eventName);
    if (listener) {
      try {
        await listener(payment);
      } catch (error) {
        console.error(`Error in payment listener for ${eventName}:`, error);
      }
    }
  }
}
