import type {
  AppError,
  ApproveCorrectionInput,
  CreateCorrectionInput,
  RejectCorrectionInput,
  VersionInput,
} from '@hrms/data-access';
import type { CorrectionRequest, CorrectionRequestId, DataMode } from '@hrms/domain';
import type { UseMutationResult } from '@tanstack/react-query';
import { useAppMutation } from '../../query/hooks';
import { attendanceKeys } from '../attendance/keys';
import { auditKeys } from '../audit/keys';
import { dashboardKeys } from '../dashboards/keys';
import { notificationKeys } from '../notifications/keys';
import { correctionKeys } from './keys';

/** A request changes the queue, the day's "pending" marker and (on approval) the record. */
const invalidateCorrections = ({ mode }: { mode: DataMode }) => [
  correctionKeys.all(mode),
  attendanceKeys.all(mode),
  dashboardKeys.all(mode),
  notificationKeys.all(mode),
  auditKeys.all(mode),
];

/** `POST /attendance/corrections`. */
export function useCreateCorrection(): UseMutationResult<
  CorrectionRequest,
  AppError,
  CreateCorrectionInput
> {
  return useAppMutation({
    mutationFn: (services, input: CreateCorrectionInput) => services.corrections.create(input),
    invalidate: invalidateCorrections,
  });
}

/** Approve: applies the times to the attendance record and recomputes its flags. */
export function useApproveCorrection(): UseMutationResult<
  CorrectionRequest,
  AppError,
  { id: CorrectionRequestId; input: ApproveCorrectionInput }
> {
  return useAppMutation({
    mutationFn: (
      services,
      { id, input }: { id: CorrectionRequestId; input: ApproveCorrectionInput },
    ) => services.corrections.approve(id, input),
    invalidate: invalidateCorrections,
  });
}

/** Reject: `comment` is required. */
export function useRejectCorrection(): UseMutationResult<
  CorrectionRequest,
  AppError,
  { id: CorrectionRequestId; input: RejectCorrectionInput }
> {
  return useAppMutation({
    mutationFn: (
      services,
      { id, input }: { id: CorrectionRequestId; input: RejectCorrectionInput },
    ) => services.corrections.reject(id, input),
    invalidate: invalidateCorrections,
  });
}

/** The requester withdraws a pending request. */
export function useCancelCorrection(): UseMutationResult<
  CorrectionRequest,
  AppError,
  { id: CorrectionRequestId; input: VersionInput }
> {
  return useAppMutation({
    mutationFn: (services, { id, input }: { id: CorrectionRequestId; input: VersionInput }) =>
      services.corrections.cancel(id, input),
    invalidate: invalidateCorrections,
  });
}
