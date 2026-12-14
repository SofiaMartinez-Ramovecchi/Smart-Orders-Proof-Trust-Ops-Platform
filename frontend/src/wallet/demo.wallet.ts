import type { WalletAdapter } from './wallet';

/** Simulated wallet for the demo mode: no extension, no real keys. */
export class DemoWallet implements WalletAdapter {
  readonly name = 'Demo';
  constructor(private readonly publicKey: string) {}
  isAvailable() {
    return true;
  }
  async connect() {
    return { publicKey: this.publicKey };
  }
  async signMessage(message: string) {
    return `demo-signature:${this.publicKey}:${message}`;
  }
  async disconnect() {}
}
