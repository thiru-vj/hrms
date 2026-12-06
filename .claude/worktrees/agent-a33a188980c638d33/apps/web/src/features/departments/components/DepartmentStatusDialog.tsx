'use client';

import { useActivateDepartment, useDeactivateDepartment } from '@hrms/app-core';
import type { Department } from '@hrms/domain';
import { toast } from '@hrms/ui-web';
import { useState } from 'react';
import { ConfirmDialog } from '@/shared/components';

export interface DepartmentStatusDialogProps {
  /** The department to deactivate (when active) or activate (when inactive); `null` = closed. */
  department: Department | null;
  onClose: () => void;
}

/**
 * Confirm deactivating / activating a department. The service refuses to deactivate while
 * members or sub-departments are active; that message shows inside the dialog.
 */
export function DepartmentStatusDialog({ department, onClose }: DepartmentStatusDialogProps) {
  const deactivate = useDeactivateDepartment();
  const activate = useActivateDepartment();
  // Keep the last target while the dialog animates out.
  const [shown, setShown] = useState(department);
  if (department !== null && department !== shown) setShown(department);
  const deactivating = shown?.status === 'ACTIVE';
  const name = shown?.name ?? '';

  return (
    <ConfirmDialog
      open={department !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={deactivating ? `Deactivate ${name}?` : `Activate ${name}?`}
      description={
        deactivating
          ? 'Inactive departments stay in history but can no longer be picked. Move active members and sub-departments out first.'
          : 'The department can be picked again for employees and as a parent.'
      }
      confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
      variant={deactivating ? 'destructive' : 'default'}
      onConfirm={async () => {
        if (!department) return;
        const variables = { id: department.id, input: { version: department.version } };
        if (deactivating) await deactivate.mutateAsync(variables);
        else await activate.mutateAsync(variables);
        toast.success(`${department.name} ${deactivating ? 'deactivated' : 'activated'}`);
      }}
    />
  );
}
