import type { EmployeeRef, EmploymentStatus } from '@hrms/domain';
import { Avatar, AvatarFallback, AvatarImage, StatusBadge, cn } from '@hrms/ui-web';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import {
  EMPLOYMENT_STATUS_ICON,
  EMPLOYMENT_STATUS_LABEL,
  EMPLOYMENT_STATUS_TONE,
} from '../lib/labels';

export interface EmployeeIdentityProps {
  employee: Pick<EmployeeRef, 'id' | 'fullName' | 'employeeCode' | 'avatarUrl'>;
  /** Link the name to the employee page. Default true. */
  link?: boolean;
  size?: 'sm' | 'lg';
  className?: string;
}

/** Avatar + name + code, used in tables and on the detail and profile headers. */
export function EmployeeIdentity({
  employee,
  link = true,
  size = 'sm',
  className,
}: EmployeeIdentityProps) {
  const name = link ? (
    <Link
      href={routes.employees.detail(employee.id)}
      className="text-foreground font-medium underline-offset-4 hover:underline"
      onClick={(event) => {
        event.stopPropagation();
      }}
    >
      {employee.fullName}
    </Link>
  ) : (
    <span className="text-foreground font-medium">{employee.fullName}</span>
  );
  return (
    <div className={cn('flex min-w-0 items-center gap-3', className)}>
      <Avatar className={size === 'lg' ? 'size-14 text-lg' : 'size-8'}>
        {employee.avatarUrl ? <AvatarImage src={employee.avatarUrl} alt="" /> : null}
        <AvatarFallback name={employee.fullName} aria-hidden />
      </Avatar>
      <div className="min-w-0">
        <div className={cn('truncate', size === 'lg' && 'text-xl')}>{name}</div>
        <div className="text-muted-foreground truncate text-xs">{employee.employeeCode}</div>
      </div>
    </div>
  );
}

export function EmploymentStatusBadge({ status }: { status: EmploymentStatus }) {
  return (
    <StatusBadge
      tone={EMPLOYMENT_STATUS_TONE[status]}
      label={EMPLOYMENT_STATUS_LABEL[status]}
      icon={EMPLOYMENT_STATUS_ICON[status]}
    />
  );
}
