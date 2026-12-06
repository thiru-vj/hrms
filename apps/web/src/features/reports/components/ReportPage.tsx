'use client';

import type { ReportType } from '@hrms/domain';
import {
  attendanceMonthlySpec,
  attendanceSpec,
  availabilitySpec,
  departmentsSpec,
  employeesSpec,
  leaveUtilizationSpec,
} from './report-specs';
import { ReportView } from './ReportView';

/** `/reports/[reportType]`: the report builder for one type (validated by the route). */
export function ReportPage({ type }: { type: ReportType }) {
  // One view per type, keyed so switching reports starts from a fresh state.
  switch (type) {
    case 'employees':
      return <ReportView key={type} spec={employeesSpec} />;
    case 'attendance':
      return <ReportView key={type} spec={attendanceSpec} />;
    case 'attendance-monthly':
      return <ReportView key={type} spec={attendanceMonthlySpec} />;
    case 'leave-utilization':
      return <ReportView key={type} spec={leaveUtilizationSpec} />;
    case 'departments':
      return <ReportView key={type} spec={departmentsSpec} />;
    case 'availability':
      return <ReportView key={type} spec={availabilitySpec} />;
  }
}
