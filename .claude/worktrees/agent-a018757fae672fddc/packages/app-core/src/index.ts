/**
 * Public surface of @hrms/app-core: the platform-neutral React layer (doc 11 §2) shared by
 * web and mobile. Feature agents add hooks in `features/<name>/` only; this file already
 * re-exports every feature.
 */
export * from './config';
export * from './session';
export * from './services';
export * from './query';
export * from './permissions';

export * from './features/approvals';
export * from './features/attendance';
export * from './features/audit';
export * from './features/auth';
export * from './features/corrections';
export * from './features/dashboards';
export * from './features/departments';
export * from './features/designations';
export * from './features/employees';
export * from './features/holidays';
export * from './features/leave';
export * from './features/leave-policies';
export * from './features/leave-types';
export * from './features/me';
export * from './features/notifications';
export * from './features/reports';
export * from './features/schedules';
export * from './features/settings';
export * from './features/system';
