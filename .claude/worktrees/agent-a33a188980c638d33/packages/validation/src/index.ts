/**
 * Public surface of @hrms/validation: Zod schemas for forms and service inputs.
 * Each `*Schema`'s output type equals (or, for forms with confirm fields, extends) the
 * matching `@hrms/data-access` input type; see `src/__tests__/input-alignment.test.ts`.
 * Use `z.input<typeof schema>` as the form-values type and the schema with
 * `@hookform/resolvers/zod` in the UI.
 */
export * from './attendance/correction.schema';
export * from './auth/auth.schema';
export * from './common/code';
export * from './common/primitives';
export * from './departments/department.schema';
export * from './designations/designation.schema';
export * from './employees/employee.schema';
export * from './holidays/holiday.schema';
export * from './leave/leave.schema';
export * from './profile/profile.schema';
export * from './schedules/schedule.schema';
export * from './settings/settings.schema';
