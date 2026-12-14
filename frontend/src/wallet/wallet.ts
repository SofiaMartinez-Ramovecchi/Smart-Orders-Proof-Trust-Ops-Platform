/**
 * Wallet Adapter — see docs/technical/frontend-test-strategy.md §3.2.
 * Wallets are external and non-deterministic, so the UI only depends on this.
 */
export interface WalletAdapter {
  readonly name: string;
  isAvailable(): boolean;
  connect(): Promise<{ publicKey: string }>;
  signMessage(message: string): Promise<string>;
  disconnect(): Promise<void>;
}
