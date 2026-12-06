/** Static, non-environment app settings. Environment-driven values live in `./env`. */
export const appConfig = {
  name: 'HRMS',
  shortName: 'HRMS',
  description: 'Modular, multi-tenant human resource management: people, attendance and leave.',
  /** Landing route after sign-in and for `/`. */
  homeRoute: '/dashboard',
  /** Max content width of workspace pages, in px (doc 08 §1). */
  contentMaxWidth: 1440,
  /** localStorage key used by next-themes. */
  themeStorageKey: 'hrms.theme',
} as const;

export type AppConfig = typeof appConfig;
