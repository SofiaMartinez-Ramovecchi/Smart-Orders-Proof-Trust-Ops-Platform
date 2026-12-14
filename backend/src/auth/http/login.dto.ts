export class LoginDto {
  message: string;
  signature: string;
  /** Backend name. */
  publicKey?: string;
  /** Contract name (docs/contracts/auth-login.http.contract.json); same value. */
  wallet?: string;
}
