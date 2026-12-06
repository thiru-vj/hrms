import type { ReportService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `reports` in demo mode. Implemented in B24.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createReportService(_ctx: MockContext): ReportService {
  const todo = notImplemented('reports');
  return {
    run: todo('run'),
    exportCsv: todo('exportCsv'),
  };
}
