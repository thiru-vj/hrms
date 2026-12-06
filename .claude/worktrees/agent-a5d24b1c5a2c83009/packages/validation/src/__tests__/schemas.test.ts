import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  adjustBalanceSchema,
  approveLeaveSchema,
  assignRolesSchema,
  cancelLeaveSchema,
  changePasswordSchema,
  companySettingsSchema,
  correctionDecisionSchema,
  correctionRequestSchema,
  departmentFormSchema,
  designationFormSchema,
  employeeCreateSchema,
  employeeDeactivateSchema,
  employeeUpdateSchema,
  forgotPasswordSchema,
  holidayFormSchema,
  leaveApplicationSchema,
  leaveDecisionSchema,
  leavePolicyFormSchema,
  leaveTypeFormSchema,
  liveLoginSchema,
  profileUpdateSchema,
  rejectLeaveSchema,
  resetPasswordSchema,
  scheduleFormSchema,
} from '../index';

/** Paths of the issues a schema reports for `input` (`[]` = valid). */
function issuePaths(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
}

describe('auth', () => {
  it('live login normalizes workspace and email', () => {
    expect(
      liveLoginSchema.parse({
        workspace: ' Lumen-Works ',
        email: ' Sam@Lumen.Test ',
        password: 'x',
      }),
    ).toEqual({ workspace: 'lumen-works', email: 'sam@lumen.test', password: 'x' });
    expect(
      issuePaths(liveLoginSchema, { workspace: '-bad-', email: 'nope', password: '' }),
    ).toEqual(['workspace', 'email', 'password']);
    expect(issuePaths(forgotPasswordSchema, { workspace: 'acme', email: 'a@b.co' })).toEqual([]);
  });

  it.each([
    ['too short', 'short-pass1', ['newPassword']],
    ['common', 'Password1234', ['newPassword']],
    ['repetitive', 'aaaaaaaaaaaaaa', ['newPassword']],
    ['mismatch', 'correct horse battery', ['confirmPassword']],
    ['valid', 'correct horse battery staple', []],
  ])('reset password policy: %s', (_name, password, paths) => {
    const confirm = paths.includes('confirmPassword') ? 'something else entirely' : password;
    expect(
      issuePaths(resetPasswordSchema, {
        token: 't',
        newPassword: password,
        confirmPassword: confirm,
      }),
    ).toEqual(paths);
  });

  it('change password must differ from the current one', () => {
    const same = 'correct horse battery staple';
    expect(
      issuePaths(changePasswordSchema, {
        currentPassword: same,
        newPassword: same,
        confirmPassword: same,
      }),
    ).toEqual(['newPassword']);
    expect(
      issuePaths(changePasswordSchema, {
        currentPassword: 'old one',
        newPassword: same,
        confirmPassword: same,
      }),
    ).toEqual([]);
  });
});

describe('profile', () => {
  it('turns empty strings into null and strips other fields', () => {
    expect(
      profileUpdateSchema.parse({
        phone: '',
        personalEmail: ' Me@Home.Test ',
        address: null,
        emergencyContact: { name: 'Ana Lee', relationship: 'Sister', phone: '+1 (555) 010-2000' },
        version: 3,
        workEmail: 'hacker@x.test',
      }),
    ).toEqual({
      phone: null,
      personalEmail: 'me@home.test',
      address: null,
      emergencyContact: { name: 'Ana Lee', relationship: 'Sister', phone: '+1 (555) 010-2000' },
      version: 3,
    });
  });

  it('validates nested fields', () => {
    expect(
      issuePaths(profileUpdateSchema, {
        phone: 'abc',
        personalEmail: 'nope',
        address: { line1: '', city: 'Pune', countryCode: 'India' },
        emergencyContact: null,
      }),
    ).toEqual(['phone', 'personalEmail', 'address.line1', 'address.countryCode', 'version']);
  });
});

describe('employees', () => {
  const valid = {
    firstName: 'Jordan',
    lastName: 'Lee',
    workEmail: 'Jordan.Lee@Lumen.Test',
    dateOfBirth: '1995-04-02',
    address: null,
    emergencyContact: null,
    departmentId: 'd-eng',
    designationId: '',
    reportingManagerId: 'e-sam',
    employmentType: 'FULL_TIME',
    dateOfJoining: '2024-01-15',
    timeZone: 'Asia/Kolkata',
    roles: ['STAFF'],
  };

  it('create: fills nulls and keeps ids', () => {
    expect(employeeCreateSchema.parse(valid)).toEqual({
      ...valid,
      workEmail: 'jordan.lee@lumen.test',
      personalEmail: null,
      phone: null,
      gender: null,
      designationId: null,
      workScheduleId: null,
    });
  });

  it.each([
    ['birth after joining', { dateOfBirth: '2025-01-01' }, ['dateOfBirth']],
    ['no roles', { roles: [] }, ['roles']],
    ['duplicate roles', { roles: ['STAFF', 'STAFF'] }, ['roles']],
    ['unknown role', { roles: ['ROOT'] }, ['roles.0']],
    ['bad zone', { timeZone: 'Mars/Base' }, ['timeZone']],
    ['bad date', { dateOfJoining: '2024-02-30' }, ['dateOfJoining']],
  ])('create rejects %s', (_name, patch, paths) => {
    expect(issuePaths(employeeCreateSchema, { ...valid, ...patch })).toEqual(paths);
  });

  it('update requires a version and ignores manager/roles', () => {
    expect(issuePaths(employeeUpdateSchema, valid)).toEqual(['version']);
    const parsed = employeeUpdateSchema.parse({ ...valid, version: 2 });
    expect(parsed).not.toHaveProperty('roles');
    expect(parsed).not.toHaveProperty('reportingManagerId');
  });

  it('deactivate and roles', () => {
    expect(
      issuePaths(employeeDeactivateSchema, {
        exitDate: '2026-12-31',
        status: 'ACTIVE',
        reason: 'x',
        version: 1,
      }),
    ).toEqual(['status']);
    expect(assignRolesSchema.parse({ roles: ['MANAGER', 'STAFF'], version: 1 }).roles).toEqual([
      'MANAGER',
      'STAFF',
    ]);
  });
});

describe('organization forms', () => {
  it('department and designation codes are normalized', () => {
    expect(
      departmentFormSchema.parse({ code: ' eng ', name: 'Engineering', parentId: '' }),
    ).toEqual({
      code: 'ENG',
      name: 'Engineering',
      description: null,
      parentId: null,
      headEmployeeId: null,
    });
    expect(issuePaths(departmentFormSchema, { code: 'e', name: '' })).toEqual(['code', 'name']);
    expect(issuePaths(designationFormSchema, { code: 'SE2', title: 'Engineer', level: 0 })).toEqual(
      ['level'],
    );
  });

  it('holiday', () => {
    expect(
      issuePaths(holidayFormSchema, { date: '2026-12-25', name: 'Christmas', type: 'PUBLIC' }),
    ).toEqual([]);
    expect(issuePaths(holidayFormSchema, { date: '25/12/2026', name: 'X', type: 'BANK' })).toEqual([
      'date',
      'type',
    ]);
  });

  it('schedule: sorted distinct working days, night shifts allowed', () => {
    const base = {
      name: 'Night',
      startTime: '22:00',
      endTime: '06:00',
      graceMinutes: 0,
      isDefault: false,
    };
    expect(scheduleFormSchema.parse({ ...base, workingDays: [5, 1, 3] }).workingDays).toEqual([
      1, 3, 5,
    ]);
    expect(issuePaths(scheduleFormSchema, { ...base, workingDays: [] })).toEqual(['workingDays']);
    expect(issuePaths(scheduleFormSchema, { ...base, workingDays: [1, 1] })).toEqual([
      'workingDays',
    ]);
    expect(issuePaths(scheduleFormSchema, { ...base, workingDays: [8] })).toEqual([
      'workingDays.0',
    ]);
    expect(issuePaths(scheduleFormSchema, { ...base, endTime: '22:00', workingDays: [1] })).toEqual(
      ['endTime'],
    );
    expect(issuePaths(scheduleFormSchema, { ...base, graceMinutes: -1, workingDays: [1] })).toEqual(
      ['graceMinutes'],
    );
  });
});

describe('attendance corrections', () => {
  const base = { workDate: '2026-12-04', reason: 'Forgot to check out' };
  it.each([
    ['check-out only', { checkInTime: null, checkOutTime: '18:30' }, []],
    ['both, in order', { checkInTime: '09:30', checkOutTime: '18:30' }, []],
    ['neither', { checkInTime: '', checkOutTime: null }, ['checkInTime']],
    ['out before in', { checkInTime: '18:30', checkOutTime: '09:30' }, ['checkOutTime']],
    ['bad time', { checkInTime: '9:30', checkOutTime: null }, ['checkInTime']],
  ])('%s', (_name, patch, paths) => {
    expect(issuePaths(correctionRequestSchema, { ...base, ...patch })).toEqual(paths);
  });

  it('reject decision requires a comment', () => {
    expect(
      issuePaths(correctionDecisionSchema, { decision: 'REJECT', comment: ' ', version: 1 }),
    ).toEqual(['comment']);
    expect(issuePaths(correctionDecisionSchema, { decision: 'APPROVE', version: 1 })).toEqual([]);
  });
});

describe('leave', () => {
  const base = { leaveTypeId: 'lt-casual', reason: 'Family event' };
  it.each([
    ['full day', '2026-12-07', 'FULL', '2026-12-07', 'FULL', []],
    ['same-day morning', '2026-12-07', 'FIRST_HALF', '2026-12-07', 'FIRST_HALF', []],
    [
      'same-day mixed halves',
      '2026-12-07',
      'FIRST_HALF',
      '2026-12-07',
      'SECOND_HALF',
      ['endSession'],
    ],
    ['end before start', '2026-12-08', 'FULL', '2026-12-07', 'FULL', ['endDate']],
    [
      'multi-day starting FIRST_HALF',
      '2026-12-07',
      'FIRST_HALF',
      '2026-12-09',
      'FULL',
      ['startSession'],
    ],
    [
      'multi-day ending SECOND_HALF',
      '2026-12-07',
      'FULL',
      '2026-12-09',
      'SECOND_HALF',
      ['endSession'],
    ],
    ['afternoon to morning', '2026-12-07', 'SECOND_HALF', '2026-12-09', 'FIRST_HALF', []],
    ['invalid date skips span rules', '2026-02-30', 'FULL', '2026-12-09', 'FULL', ['startDate']],
  ])('%s', (_name, startDate, startSession, endDate, endSession, paths) => {
    expect(
      issuePaths(leaveApplicationSchema, { ...base, startDate, startSession, endDate, endSession }),
    ).toEqual(paths);
  });

  it('requires a reason when applying', () => {
    expect(
      issuePaths(leaveApplicationSchema, {
        leaveTypeId: 'lt',
        startDate: '2026-12-07',
        endDate: '2026-12-07',
        startSession: 'FULL',
        endSession: 'FULL',
        reason: '  ',
      }),
    ).toEqual(['reason']);
  });

  it('decision: reject requires a comment; approve does not', () => {
    expect(issuePaths(leaveDecisionSchema, { decision: 'REJECT', comment: '' })).toEqual([
      'comment',
    ]);
    expect(leaveDecisionSchema.parse({ decision: 'APPROVE', comment: '' })).toEqual({
      decision: 'APPROVE',
      comment: null,
    });
    expect(issuePaths(rejectLeaveSchema, { comment: '', version: 1 })).toEqual(['comment']);
    expect(approveLeaveSchema.parse({ version: 1 })).toEqual({ comment: null, version: 1 });
    expect(cancelLeaveSchema.parse({ reason: '', version: 2 })).toEqual({
      reason: null,
      version: 2,
    });
  });

  it('balance adjustments are non-zero half-day steps', () => {
    expect(
      issuePaths(adjustBalanceSchema, { delta: -1.5, note: 'Correction', version: 1 }),
    ).toEqual([]);
    expect(issuePaths(adjustBalanceSchema, { delta: 0, note: 'x', version: 1 })).toEqual(['delta']);
    expect(issuePaths(adjustBalanceSchema, { delta: 0.3, note: 'x', version: 1 })).toEqual([
      'delta',
    ]);
  });
});

describe('settings', () => {
  const company = {
    name: 'Lumen Works',
    timeZone: 'Asia/Kolkata',
    countryCode: 'in',
    leaveYearStartMonth: 4,
    weekendDays: [7, 6],
    weekStartsOn: 1,
    version: 5,
  };

  it('company settings', () => {
    expect(companySettingsSchema.parse(company)).toMatchObject({
      countryCode: 'IN',
      weekendDays: [6, 7],
    });
    expect(
      issuePaths(companySettingsSchema, {
        ...company,
        timeZone: 'Nowhere',
        leaveYearStartMonth: 13,
        weekendDays: [1, 2, 3, 4, 5, 6, 7],
        weekStartsOn: 0,
      }),
    ).toEqual(['timeZone', 'leaveYearStartMonth', 'weekendDays', 'weekStartsOn']);
  });

  it('leave type and policy', () => {
    expect(
      issuePaths(leaveTypeFormSchema, {
        code: 'casual',
        name: 'Casual',
        isPaid: true,
        requiresBalance: true,
        allowHalfDay: true,
      }),
    ).toEqual([]);
    const policy = {
      leaveTypeId: 'lt-casual',
      annualEntitlement: 12,
      accrualMethod: 'MONTHLY',
      carryForwardMax: 5,
      maxConsecutiveDays: null,
      minNoticeDays: 1,
      allowNegativeBalance: false,
      countHolidaysAndWeekends: false,
      effectiveFrom: '2026-01-01',
    };
    expect(leavePolicyFormSchema.parse(policy).maxConsecutiveDays).toBeNull();
    expect(issuePaths(leavePolicyFormSchema, { ...policy, carryForwardMax: 20 })).toEqual([
      'carryForwardMax',
    ]);
    expect(
      issuePaths(leavePolicyFormSchema, { ...policy, annualEntitlement: 12.25, minNoticeDays: -1 }),
    ).toEqual(['annualEntitlement', 'minNoticeDays']);
  });
});
