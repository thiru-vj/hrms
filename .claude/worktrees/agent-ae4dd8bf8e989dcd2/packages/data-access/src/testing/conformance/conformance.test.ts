/**
 * Self-test of the conformance kit: a minimal in-memory adapter that honours the contract
 * must pass every generic suite.
 */
import { permissionsFor } from '@hrms/domain';
import type {
  AuthSession,
  CurrentUser,
  EmployeeId,
  EmployeeSummary,
  PersonaKey,
  Role,
  UserId,
} from '@hrms/domain';
import { paginate } from '../../common/page';
import { AppError } from '../../errors/app-error';
import { createStubService } from '../../factory/stub-service';
import type { HrmsServices } from '../../services';
import { SERVICE_NAMES } from '../../services';
import {
  CORE_SUITES,
  appErrorConformance,
  defineConformanceSuite,
  pagingConformance,
} from './index';

const ROLE_BY_PERSONA: Record<PersonaKey, Role> = {
  admin: 'ADMIN',
  manager: 'MANAGER',
  staff: 'STAFF',
};

const people: EmployeeSummary[] = ['Lee', 'adams', 'Patel', 'Morgan', 'Zhou', 'Baker', 'Ng'].map(
  (lastName, i) => ({
    id: `e-${i}` as EmployeeId,
    employeeCode: `EMP-0000${i + 1}`,
    firstName: 'Test',
    lastName,
    fullName: `Test ${lastName}`,
    workEmail: `${lastName.toLowerCase()}@demo.test`,
    avatarUrl: null,
    department: null,
    designation: null,
    manager: null,
    employmentType: 'FULL_TIME',
    employmentStatus: 'ACTIVE',
    dateOfJoining: '2024-01-01',
  }),
);

function createFakeServices(): HrmsServices {
  let session: AuthSession | null = null;
  const stubs = Object.fromEntries(
    SERVICE_NAMES.map((n) => [n, createStubService(n)]),
  ) as unknown as HrmsServices;
  const requireUser = (): CurrentUser => {
    if (!session) throw AppError.of('UNAUTHENTICATED');
    return session.user;
  };

  return {
    ...stubs,
    system: { getDataMode: () => 'demo', resetDemoData: () => Promise.resolve() },
    auth: {
      ...stubs.auth,
      loginAsPersona: (persona) => {
        const role = ROLE_BY_PERSONA[persona];
        const user = {
          id: `u-${persona}` as UserId,
          roles: [role],
          permissions: permissionsFor([role]),
        } as unknown as CurrentUser;
        session = { mode: 'demo', user, expiresAt: null };
        return Promise.resolve(session);
      },
      getSession: () => Promise.resolve(session),
      logout: () => {
        session = null;
        return Promise.resolve();
      },
    },
    me: {
      ...stubs.me,
      get: () => Promise.resolve().then(requireUser),
    },
    employees: {
      ...stubs.employees,
      list: (query) =>
        Promise.resolve().then(() => {
          requireUser();
          return paginate(people, query, {
            accessors: { lastName: (e) => e.lastName, employeeCode: (e) => e.employeeCode },
          });
        }),
      get: () => Promise.reject(AppError.of('NOT_FOUND')),
    },
  };
}

defineConformanceSuite('fake adapter (kit self-test)', createFakeServices, {
  suites: [
    ...CORE_SUITES,
    appErrorConformance([
      {
        name: 'employees.get unknown id → not_found',
        persona: 'admin',
        run: (s) => s.employees.get('missing' as EmployeeId),
        kind: 'not_found',
        code: 'NOT_FOUND',
      },
      {
        name: 'unimplemented service → server error',
        run: (s) => s.audit.list({}),
        kind: 'server',
        code: 'NOT_IMPLEMENTED_IN_DEMO',
      },
    ]),
    pagingConformance({
      name: 'employees.list',
      persona: 'admin',
      list: (s, q) => s.employees.list(q),
      id: (e) => e.id,
      sort: { field: 'lastName', value: (e) => e.lastName },
    }),
  ],
});

// A custom signIn hook (live adapters log in with seeded accounts instead of personas).
defineConformanceSuite('fake adapter with custom sign-in', createFakeServices, {
  signIn: async (services, persona) => {
    await services.auth.loginAsPersona(persona);
  },
});
