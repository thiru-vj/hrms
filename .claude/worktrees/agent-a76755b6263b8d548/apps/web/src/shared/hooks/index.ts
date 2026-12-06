/** Shared hooks (B11). Import from `@/shared/hooks`. */
export { showAppErrorToast, useAppErrorToast, type AppErrorToastOptions } from './useAppErrorToast';
export { DEFAULT_DEBOUNCE_MS, useDebounce } from './useDebounce';
export { BREAKPOINTS, useMediaQuery } from './useMediaQuery';
export {
  LIST_PARAM,
  PAGE_SIZE_OPTIONS,
  countActiveFilters,
  enumFilter,
  parseListQueryState,
  serializeListQueryState,
  textFilter,
  useListQueryState,
  type FilterDef,
  type FilterDefs,
  type FilterValues,
  type NoFilters,
  type ListQueryConfig,
  type ListQueryState,
  type ListQueryStateResult,
  type ListQueryValue,
} from './useUrlState';
