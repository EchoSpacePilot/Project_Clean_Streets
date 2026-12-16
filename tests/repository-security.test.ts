import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRepository } from '../apps/web/src/server/repository';
import { analysisSchema } from '@clean-streets/contracts';
afterEach(() => vi.unstubAllEnvs());
describe('trust boundaries', () => {
  it('refuses preview identities in a production server', async () => {
    vi.stubEnv('APP_MODE', 'demo');
    vi.stubEnv('NODE_ENV', 'production');
    await expect(
      getRepository(
        new Request('http://localhost/api/v1/me', {
          headers: { 'X-Demo-Actor': 'reviewer' },
        }),
      ),
    ).rejects.toThrow(/disabled in production/);
  });
  it('rejects a fabricated safe result from an unconfigured service', () => {
    expect(
      analysisSchema.safeParse({
        schemaVersion: '1',
        task: 'screening',
        outcome: 'no_hazard_detected',
        source: 'unconfigured',
        confidence: 1,
        modelVersion: null,
        explanation: 'safe',
      }).success,
    ).toBe(false);
  });
});
