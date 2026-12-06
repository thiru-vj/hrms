import type { Metadata } from 'next';
import { NewEmployeePage } from '@/features/employees';

export const metadata: Metadata = { title: 'New employee' };

export default function NewEmployeeRoute() {
  return <NewEmployeePage />;
}
