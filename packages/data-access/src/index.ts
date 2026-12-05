/**
 * Public surface of @hrms/data-access: the contract between the UI and any data source.
 * Service ports, AppError, pagination/query types, StorageDriver and createServices().
 * Adapters implement `HrmsServices`; they are injected as loaders, never imported here.
 * The conformance kit lives in `@hrms/data-access/testing`.
 */
export * from './common';
export * from './errors';
export * from './factory';
export { SERVICE_NAMES } from './services';
export type * from './services';
export * from './storage';
