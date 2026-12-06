import type { SettingsService } from '@hrms/data-access';
import type { MockContext } from '../context';
import { notImplemented } from './not-implemented';

/**
 * `settings` in demo mode. Implemented in B27.
 * Replace each `todo(...)` with a real method; see the feature-agent guide in the README.
 */
export function createSettingsService(_ctx: MockContext): SettingsService {
  const todo = notImplemented('settings');
  return {
    getCompany: todo('getCompany'),
    updateCompany: todo('updateCompany'),
    getApprovalPolicy: todo('getApprovalPolicy'),
  };
}
