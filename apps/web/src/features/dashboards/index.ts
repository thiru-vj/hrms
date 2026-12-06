/** Public surface of the dashboards feature (B23): `/dashboard` and its chart pieces. */
export { DashboardPage } from './components/DashboardPage';
export { AdminDashboard } from './components/AdminDashboard';
export { ManagerDashboard } from './components/ManagerDashboard';
export { StaffDashboard } from './components/StaffDashboard';
export {
  AttendanceTrendChart,
  type AttendanceTrendChartProps,
} from './components/charts/AttendanceTrendChart';
export {
  BarListChart,
  type BarListChartProps,
  type BarListDatum,
} from './components/charts/BarListChart';
export { ChartDataTable, type ChartDataTableProps } from './components/charts/ChartDataTable';
