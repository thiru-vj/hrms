import { describe, expect, it } from 'vitest';
import { EnvValidationError, parsePublicEnv } from './env';
import type { RawPublicEnv } from './env';

const valid: RawPublicEnv = {
  NEXT_PUBLIC_DATA_MODES: 'demo,live',
  NEXT_PUBLIC_DEFAULT_MODE: 'live',
  NEXT_PUBLIC_API_BASE_URL: 'http://localhost:8080/',
  NEXT_PUBLIC_API_PROFILE: 'standard',
  NEXT_PUBLIC_DEMO_LATENCY_MS: '150-500',
};

describe('parsePublicEnv', () => {
  it('parses a complete configuration', () => {
    expect(parsePublicEnv(valid)).toEqual({
      dataModes: ['demo', 'live'],
      defaultMode: 'live',
      apiBaseUrl: 'http://localhost:8080',
      apiProfile: 'standard',
      demoLatencyMs: { min: 150, max: 500 },
    });
  });

  it('applies demo-friendly defaults when nothing is set', () => {
    expect(parsePublicEnv({})).toEqual({
      dataModes: ['demo'],
      defaultMode: 'demo',
      apiBaseUrl: undefined,
      apiProfile: 'standard',
      demoLatencyMs: { min: 150, max: 500 },
    });
  });

  it('treats blank values as unset', () => {
    const env = parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: '', NEXT_PUBLIC_DEFAULT_MODE: ' ' });
    expect(env.apiBaseUrl).toBeUndefined();
    expect(env.defaultMode).toBe('demo');
  });

  it('normalises the mode list (whitespace, case, duplicates)', () => {
    const env = parsePublicEnv({ NEXT_PUBLIC_DATA_MODES: ' Live , demo,live ' });
    expect(env.dataModes).toEqual(['live', 'demo']);
    expect(env.defaultMode).toBe('live');
  });

  it('rejects an unknown mode', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_DATA_MODES: 'demo,staging' })).toThrow(
      /NEXT_PUBLIC_DATA_MODES[\s\S]*unknown mode "staging"/,
    );
  });

  it('rejects an empty mode list', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_DATA_MODES: ',' })).toThrow(EnvValidationError);
  });

  it('rejects a default mode that is not enabled', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_DATA_MODES: 'demo', NEXT_PUBLIC_DEFAULT_MODE: 'live' }),
    ).toThrow(/NEXT_PUBLIC_DEFAULT_MODE[\s\S]*not one of the enabled modes/);
  });

  it('rejects a non-http API base URL', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: 'localhost:8080' })).toThrow(
      /NEXT_PUBLIC_API_BASE_URL/,
    );
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_BASE_URL: 'ftp://example.com' })).toThrow(
      /NEXT_PUBLIC_API_BASE_URL/,
    );
  });

  it('rejects an invalid API profile', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_API_PROFILE: 'Not Valid' })).toThrow(
      /NEXT_PUBLIC_API_PROFILE/,
    );
  });

  it.each(['fast', '500', '500-150', '-1-10', '1-2-3'])('rejects the latency range %j', (value) => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_DEMO_LATENCY_MS: value })).toThrow(
      /NEXT_PUBLIC_DEMO_LATENCY_MS/,
    );
  });

  it('accepts a zero latency range with spaces', () => {
    expect(parsePublicEnv({ NEXT_PUBLIC_DEMO_LATENCY_MS: '0 - 0' }).demoLatencyMs).toEqual({
      min: 0,
      max: 0,
    });
  });

  it('reports every problem at once in a readable message', () => {
    let error: unknown;
    try {
      parsePublicEnv({ NEXT_PUBLIC_DATA_MODES: 'nope', NEXT_PUBLIC_DEMO_LATENCY_MS: 'x' });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(EnvValidationError);
    const message = (error as Error).message;
    expect(message).toContain('Invalid public environment configuration');
    expect(message).toContain('NEXT_PUBLIC_DATA_MODES');
    expect(message).toContain('NEXT_PUBLIC_DEMO_LATENCY_MS');
  });
});
