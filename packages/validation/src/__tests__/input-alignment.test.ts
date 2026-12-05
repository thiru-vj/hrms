/**
 * Type-level proof that schema outputs line up with the @hrms/data-access input types.
 * "Exact" = mutually assignable; "extends" = the form has extra UI-only fields
 * (confirm password, decision) and its output is assignable to the input.
 * These assertions are checked by `tsc` (typecheck); the runtime part is trivial.
 */
import type {
  AdjustBalanceInput,
  ApproveLeaveInput,
  AssignHeadInput,
  AssignManagerInput,
  AssignRolesInput,
  AssignScheduleInput,
  CancelLeaveInput,
  ChangePasswordInput,
  CreateCorrectionInput,
  CreateDepartmentInput,
  CreateDesignationInput,
  CreateEmployeeInput,
  CreateHolidayInput,
  CreateLeavePolicyInput,
  CreateLeaveTypeInput,
  CreateScheduleInput,
  DeactivateEmployeeInput,
  ForgotPasswordInput,
  LeaveApplicationInput,
  LeavePreviewInput,
  LoginInput,
  RejectLeaveInput,
  ResetPasswordInput,
  UpdateCompanySettingsInput,
  UpdateDepartmentInput,
  UpdateDesignationInput,
  UpdateEmployeeInput,
  UpdateHolidayInput,
  UpdateLeavePolicyInput,
  UpdateLeaveTypeInput,
  UpdateProfileInput,
  UpdateScheduleInput,
} from '@hrms/data-access';
import { describe, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type * as v from '../index';

type Out<S extends z.ZodType> = z.output<S>;

describe('schema outputs match data-access inputs', () => {
  it('exact matches', () => {
    expectTypeOf<Out<typeof v.liveLoginSchema>>().toExtend<LoginInput>();
    expectTypeOf<LoginInput>().toExtend<Out<typeof v.liveLoginSchema>>();
    expectTypeOf<Out<typeof v.forgotPasswordSchema>>().toExtend<ForgotPasswordInput>();
    expectTypeOf<ForgotPasswordInput>().toExtend<Out<typeof v.forgotPasswordSchema>>();

    expectTypeOf<Out<typeof v.profileUpdateSchema>>().toExtend<UpdateProfileInput>();
    expectTypeOf<UpdateProfileInput>().toExtend<Out<typeof v.profileUpdateSchema>>();

    expectTypeOf<Out<typeof v.employeeCreateSchema>>().toExtend<CreateEmployeeInput>();
    expectTypeOf<CreateEmployeeInput>().toExtend<Out<typeof v.employeeCreateSchema>>();
    expectTypeOf<Out<typeof v.employeeUpdateSchema>>().toExtend<UpdateEmployeeInput>();
    expectTypeOf<UpdateEmployeeInput>().toExtend<Out<typeof v.employeeUpdateSchema>>();
    expectTypeOf<Out<typeof v.employeeDeactivateSchema>>().toExtend<DeactivateEmployeeInput>();
    expectTypeOf<DeactivateEmployeeInput>().toExtend<Out<typeof v.employeeDeactivateSchema>>();
    expectTypeOf<Out<typeof v.assignManagerSchema>>().toExtend<AssignManagerInput>();
    expectTypeOf<AssignManagerInput>().toExtend<Out<typeof v.assignManagerSchema>>();
    expectTypeOf<Out<typeof v.assignRolesSchema>>().toExtend<AssignRolesInput>();
    expectTypeOf<AssignRolesInput>().toExtend<Out<typeof v.assignRolesSchema>>();

    expectTypeOf<Out<typeof v.departmentFormSchema>>().toExtend<CreateDepartmentInput>();
    expectTypeOf<CreateDepartmentInput>().toExtend<Out<typeof v.departmentFormSchema>>();
    expectTypeOf<Out<typeof v.departmentUpdateSchema>>().toExtend<UpdateDepartmentInput>();
    expectTypeOf<UpdateDepartmentInput>().toExtend<Out<typeof v.departmentUpdateSchema>>();
    expectTypeOf<Out<typeof v.assignHeadSchema>>().toExtend<AssignHeadInput>();
    expectTypeOf<AssignHeadInput>().toExtend<Out<typeof v.assignHeadSchema>>();

    expectTypeOf<Out<typeof v.designationFormSchema>>().toExtend<CreateDesignationInput>();
    expectTypeOf<CreateDesignationInput>().toExtend<Out<typeof v.designationFormSchema>>();
    expectTypeOf<Out<typeof v.designationUpdateSchema>>().toExtend<UpdateDesignationInput>();
    expectTypeOf<UpdateDesignationInput>().toExtend<Out<typeof v.designationUpdateSchema>>();

    expectTypeOf<Out<typeof v.holidayFormSchema>>().toExtend<CreateHolidayInput>();
    expectTypeOf<CreateHolidayInput>().toExtend<Out<typeof v.holidayFormSchema>>();
    expectTypeOf<Out<typeof v.holidayUpdateSchema>>().toExtend<UpdateHolidayInput>();
    expectTypeOf<UpdateHolidayInput>().toExtend<Out<typeof v.holidayUpdateSchema>>();

    expectTypeOf<Out<typeof v.scheduleFormSchema>>().toExtend<CreateScheduleInput>();
    expectTypeOf<CreateScheduleInput>().toExtend<Out<typeof v.scheduleFormSchema>>();
    expectTypeOf<Out<typeof v.scheduleUpdateSchema>>().toExtend<UpdateScheduleInput>();
    expectTypeOf<UpdateScheduleInput>().toExtend<Out<typeof v.scheduleUpdateSchema>>();
    expectTypeOf<Out<typeof v.assignScheduleSchema>>().toExtend<AssignScheduleInput>();
    expectTypeOf<AssignScheduleInput>().toExtend<Out<typeof v.assignScheduleSchema>>();

    expectTypeOf<Out<typeof v.correctionRequestSchema>>().toExtend<CreateCorrectionInput>();
    expectTypeOf<CreateCorrectionInput>().toExtend<Out<typeof v.correctionRequestSchema>>();

    expectTypeOf<Out<typeof v.leavePreviewSchema>>().toExtend<LeavePreviewInput>();
    expectTypeOf<LeavePreviewInput>().toExtend<Out<typeof v.leavePreviewSchema>>();
    expectTypeOf<Out<typeof v.leaveApplicationSchema>>().toExtend<LeaveApplicationInput>();
    expectTypeOf<LeaveApplicationInput>().toExtend<Out<typeof v.leaveApplicationSchema>>();
    expectTypeOf<Out<typeof v.approveLeaveSchema>>().toExtend<ApproveLeaveInput>();
    expectTypeOf<ApproveLeaveInput>().toExtend<Out<typeof v.approveLeaveSchema>>();
    expectTypeOf<Out<typeof v.rejectLeaveSchema>>().toExtend<RejectLeaveInput>();
    expectTypeOf<RejectLeaveInput>().toExtend<Out<typeof v.rejectLeaveSchema>>();
    expectTypeOf<Out<typeof v.cancelLeaveSchema>>().toExtend<CancelLeaveInput>();
    expectTypeOf<CancelLeaveInput>().toExtend<Out<typeof v.cancelLeaveSchema>>();
    expectTypeOf<Out<typeof v.adjustBalanceSchema>>().toExtend<AdjustBalanceInput>();
    expectTypeOf<AdjustBalanceInput>().toExtend<Out<typeof v.adjustBalanceSchema>>();

    expectTypeOf<Out<typeof v.companySettingsSchema>>().toExtend<UpdateCompanySettingsInput>();
    expectTypeOf<UpdateCompanySettingsInput>().toExtend<Out<typeof v.companySettingsSchema>>();
    expectTypeOf<Out<typeof v.leaveTypeFormSchema>>().toExtend<CreateLeaveTypeInput>();
    expectTypeOf<CreateLeaveTypeInput>().toExtend<Out<typeof v.leaveTypeFormSchema>>();
    expectTypeOf<Out<typeof v.leaveTypeUpdateSchema>>().toExtend<UpdateLeaveTypeInput>();
    expectTypeOf<UpdateLeaveTypeInput>().toExtend<Out<typeof v.leaveTypeUpdateSchema>>();
    expectTypeOf<Out<typeof v.leavePolicyFormSchema>>().toExtend<CreateLeavePolicyInput>();
    expectTypeOf<CreateLeavePolicyInput>().toExtend<Out<typeof v.leavePolicyFormSchema>>();
    expectTypeOf<Out<typeof v.leavePolicyUpdateSchema>>().toExtend<UpdateLeavePolicyInput>();
    expectTypeOf<UpdateLeavePolicyInput>().toExtend<Out<typeof v.leavePolicyUpdateSchema>>();
  });

  it('forms with UI-only fields extend the input', () => {
    expectTypeOf<Out<typeof v.resetPasswordSchema>>().toExtend<ResetPasswordInput>();
    expectTypeOf<Out<typeof v.changePasswordSchema>>().toExtend<ChangePasswordInput>();
  });
});
