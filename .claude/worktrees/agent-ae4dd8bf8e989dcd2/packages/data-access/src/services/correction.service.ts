import type {
  CorrectionRequest,
  CorrectionRequestId,
  CorrectionStatus,
  EmployeeId,
  IsoDate,
  LocalTime,
} from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';
import type { VersionInput } from './shared';

/**
 * `POST /attendance/corrections`. Times are wall-clock times on `workDate` in the
 * employee's zone; the adapter converts them to instants. At least one time is required.
 */
export interface CreateCorrectionInput {
  workDate: IsoDate;
  checkInTime: LocalTime | null;
  checkOutTime: LocalTime | null;
  reason: string;
}

export type CorrectionSortField = 'workDate' | 'createdAt' | 'status' | 'employeeName';

export interface CorrectionListQuery extends ListQuery<CorrectionSortField> {
  /** `mine`: the caller's own requests. `review`: requests the caller may review. */
  scope: 'mine' | 'review';
  status?: CorrectionStatus;
  employeeId?: EmployeeId;
  from?: IsoDate;
  to?: IsoDate;
}

export interface ApproveCorrectionInput extends VersionInput {
  comment: string | null;
}

export interface RejectCorrectionInput extends VersionInput {
  /** Required. */
  comment: string;
}

/** Attendance correction requests. Review needs `attendance:correction:review` (team / any). */
export interface CorrectionService {
  create(input: CreateCorrectionInput): Promise<CorrectionRequest>;
  list(query: CorrectionListQuery): Promise<Page<CorrectionRequest>>;
  get(id: CorrectionRequestId): Promise<CorrectionRequest>;
  /** Applies the times to the record and recomputes its flags. */
  approve(id: CorrectionRequestId, input: ApproveCorrectionInput): Promise<CorrectionRequest>;
  reject(id: CorrectionRequestId, input: RejectCorrectionInput): Promise<CorrectionRequest>;
  /** The requester withdraws a pending request. */
  cancel(id: CorrectionRequestId, input: VersionInput): Promise<CorrectionRequest>;
}
