import type { Metadata } from 'next';
import { SchedulesPage } from '@/features/schedules';

export const metadata: Metadata = { title: 'Work schedules' };

export default function WorkSchedulesRoute() {
  return <SchedulesPage />;
}
