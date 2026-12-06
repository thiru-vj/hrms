import type {
  DepartmentId,
  DesignationId,
  EmployeeId,
  IsoInstant,
  LeaveTypeId,
  UserId,
  WorkScheduleId,
} from '../ids';

/** Optimistic-concurrency token on every mutable aggregate (doc 05 §2). */
export interface Versioned {
  version: number;
}

export interface Timestamps {
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

/** Compact employee reference used inside other models (lists, approvals, calendars). */
export interface EmployeeRef {
  id: EmployeeId;
  employeeCode: string;
  fullName: string;
  avatarUrl: string | null;
}

/** Who did something. `employeeId`/`name` are null for service or system users. */
export interface ActorRef {
  userId: UserId;
  employeeId: EmployeeId | null;
  name: string;
}

export interface DepartmentRef {
  id: DepartmentId;
  code: string;
  name: string;
}

export interface DesignationRef {
  id: DesignationId;
  code: string;
  title: string;
  level: number;
}

export interface LeaveTypeRef {
  id: LeaveTypeId;
  code: string;
  name: string;
}

export interface WorkScheduleRef {
  id: WorkScheduleId;
  name: string;
}

export interface Address {
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  /** ISO 3166-1 alpha-2. */
  countryCode: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
