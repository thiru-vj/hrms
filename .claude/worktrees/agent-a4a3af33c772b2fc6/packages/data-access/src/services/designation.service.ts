import type { Designation, DesignationId, RecordStatus } from '@hrms/domain';
import type { ListQuery } from '../common/list-query';
import type { Page } from '../common/page';
import type { VersionInput } from './shared';

export type DesignationSortField = 'code' | 'title' | 'level' | 'employeeCount' | 'status';

export interface DesignationListQuery extends ListQuery<DesignationSortField> {
  q?: string;
  status?: RecordStatus;
  level?: number;
  parentId?: DesignationId;
}

export interface CreateDesignationInput {
  code: string;
  title: string;
  level: number;
  parentId: DesignationId | null;
}

export interface UpdateDesignationInput extends CreateDesignationInput, VersionInput {}

/** Readable by everyone (`designation:read`); writes need `designation:manage`. */
export interface DesignationService {
  list(query: DesignationListQuery): Promise<Page<Designation>>;
  /** Every designation, unpaged (pickers, hierarchy tree). */
  listAll(filter?: { status?: RecordStatus }): Promise<Designation[]>;
  get(id: DesignationId): Promise<Designation>;
  create(input: CreateDesignationInput): Promise<Designation>;
  update(id: DesignationId, input: UpdateDesignationInput): Promise<Designation>;
  deactivate(id: DesignationId, input: VersionInput): Promise<Designation>;
  activate(id: DesignationId, input: VersionInput): Promise<Designation>;
}
