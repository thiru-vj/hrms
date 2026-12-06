import { AppError } from '@hrms/data-access';
import { sleep } from '@hrms/shared-utils';

/**
 * Failure modes the demo can simulate (doc 11 §5.2, `?demoFault=network|server|slow`):
 * - `network`: every call rejects with `AppError('network', 'NETWORK_ERROR')`
 * - `server`: every call rejects with `AppError('server', 'SERVER_ERROR')`
 * - `slow`: every call is delayed by `slowMs` (default 3 s) and then succeeds
 */
export const DEMO_FAULTS = ['network', 'server', 'slow'] as const;
export type DemoFault = (typeof DEMO_FAULTS)[number];

/** Parse a `?demoFault=` value; anything unknown (or empty) means no fault. */
export function parseDemoFault(value: string | null | undefined): DemoFault | null {
  const normalized = value?.trim().toLowerCase();
  return (DEMO_FAULTS as readonly string[]).includes(normalized ?? '')
    ? (normalized as DemoFault)
    : null;
}

export interface FaultInjector {
  get(): DemoFault | null;
  set(fault: DemoFault | null): void;
  /** Apply the active fault before a call: reject, delay, or do nothing. */
  apply(correlationId: string): Promise<void>;
}

export interface FaultOptions {
  initial?: DemoFault | null;
  /** Extra delay for `slow`. Default 3000 ms. */
  slowMs?: number;
}

export function createFaultInjector(options: FaultOptions = {}): FaultInjector {
  let fault: DemoFault | null = options.initial ?? null;
  const slowMs = options.slowMs ?? 3000;
  return {
    get: () => fault,
    set: (next) => {
      fault = next;
    },
    apply: async (correlationId) => {
      switch (fault) {
        case 'network':
          throw new AppError('network', 'NETWORK_ERROR', undefined, {
            correlationId,
            details: { simulated: true },
          });
        case 'server':
          throw new AppError('server', 'SERVER_ERROR', undefined, {
            correlationId,
            status: 500,
            details: { simulated: true },
          });
        case 'slow':
          await sleep(slowMs);
          return;
        case null:
          return;
      }
    },
  };
}
