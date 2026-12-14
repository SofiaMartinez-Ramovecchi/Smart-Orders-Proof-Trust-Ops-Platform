import type { WalletAdapter } from './wallet';

type PhantomProvider = {
  isPhantom?: boolean;
  connect(): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signMessage(msg: Uint8Array, enc: 'utf8'): Promise<{ signature: Uint8Array }>;
};

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Minimal base58 encoder (signatures travel as base58, like Solana tooling). */
export function toBase58(bytes: Uint8Array): string {
  const digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = '';
  for (const b of bytes) {
    if (b !== 0) break;
    out += '1';
  }
  for (let i = digits.length - 1; i >= 0; i--) out += B58[digits[i]];
  return out;
}

function provider(): PhantomProvider | undefined {
  const w = window as unknown as { solana?: PhantomProvider; phantom?: { solana?: PhantomProvider } };
  const p = w.phantom?.solana ?? w.solana;
  return p?.isPhantom ? p : undefined;
}

export class PhantomWallet implements WalletAdapter {
  readonly name = 'Phantom';

  isAvailable() {
    return !!provider();
  }

  async connect() {
    const p = provider();
    if (!p) throw new Error('No encontramos Phantom en este navegador.');
    const res = await p.connect();
    return { publicKey: res.publicKey.toString() };
  }

  async signMessage(message: string) {
    const p = provider();
    if (!p) throw new Error('No encontramos Phantom en este navegador.');
    const { signature } = await p.signMessage(new TextEncoder().encode(message), 'utf8');
    return toBase58(signature);
  }

  async disconnect() {
    await provider()?.disconnect();
  }
}
