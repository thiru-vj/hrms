import type {
  AttendanceFilter,
  DepartmentId,
  DesignationId,
  EmployeeId,
  EmploymentStatus,
  EmploymentType,
  IsoDate,
  IsoMonth,
  LeaveTypeId,
  ReportRow,
  ReportType,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';

/** Filters per report type. Managers are always scoped to their team by the adapter. */
export interface ReportFiltersMap {
  employees: {
    q?: string;
    departmentId?: DepartmentId;
    designationId?: DesignationId;
    status?: EmploymentStatus;
    employmentType?: EmploymentType;
  };
  attendance: {
    from: IsoDate;
    to: IsoDate;
    departmentId?: DepartmentId;
    employeeId?: EmployeeId;
    status?: AttendanceFilter;
  };
  'attendance-monthly': {
    month: IsoMonth;
    departmentId?: DepartmentId;
    employeeId?: EmployeeId;
  };
  'leave-utilization': {
    /** Leave year. */
    year: number;
    departmentId?: DepartmentId;
    leaveTypeId?: LeaveTypeId;
    employeeId?: EmployeeId;
  };
  departments: {
    /** Reference date for "today" figures; default today. */
    date?: IsoDate;
  };
  availability: {
    from: IsoDate;
    to: IsoDate;
    departmentId?: DepartmentId;
  };
}
export type ReportFilters<T extends ReportType = ReportType> = ReportFiltersMap[T];

/** Platform-neutral CSV payload (no Blob): the web app turns it into a download. */
export interface CsvExport {
  filename: string;
  mimeType: 'text/csv';
  content: string;
}

/** One bar of a report summary chart. */
export interface ReportSummaryBucket {
  /** Stable key: an enum value, a department code or a leave type name. */
  key: string;
  /** Human label. */
  label: string;
  value: number;
}

/**
 * Totals over the **whole** filtered report (not one page), for the summary chart (B24).
 * `unit` says what the values count: employees, or days (employee-days / leave days).
 */
export interface ReportSummary {
  title: string;
  unit: 'employees' | 'days';
  buckets: ReportSummaryBucket[];
  /** Rows in the filtered report (= `run(...).page.totalElements`). */
  totalRows: number;
}

/** `report:read:team` (team scope) or `report:read:any` (organization). */
export interface ReportService {
  /** `GET /reports/{type}` → paged rows; sort fields are the row's keys. */
  run<T extends ReportType>(
    type: T,
    filters: ReportFilters<T>,
    query?: ListQuery<keyof ReportRow<T> & string>,
  ): Promise<Page<ReportRow<T>>>;
  /** `GET /reports/{type}/summary`: chart totals over every matching row (added in B24). */
  summary<T extends ReportType>(type: T, filters: ReportFilters<T>): Promise<ReportSummary>;
  /** `GET /reports/{type}.csv`: every matching row (RFC 4180, built with `shared-utils/toCsv`). */
  exportCsv<T extends ReportType>(type: T, filters: ReportFilters<T>): Promise<CsvExport>;
}
