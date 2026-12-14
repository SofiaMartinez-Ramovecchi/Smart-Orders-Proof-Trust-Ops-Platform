import { DemoGateway } from './demo.gateway';
import { HttpGateway } from './http.gateway';
import type { Gateway } from './gateway';

const apiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

/** VITE_API_URL empty → demo mode (sample data, no backend, no Phantom). */
export const gateway: Gateway = apiUrl ? new HttpGateway(apiUrl) : new DemoGateway();

export { GatewayError } from './gateway';
export type { Gateway } from './gateway';
