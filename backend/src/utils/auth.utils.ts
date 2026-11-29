import { createHmac } from 'node:crypto';

export function deriveUserId(sessionToken: string, secret: string): string {
  const hash = createHmac('sha256', secret).update(sessionToken).digest('hex');

  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join('-');
}
