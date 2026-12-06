# @hrms/app-core

Shared React application core: session, mode, services, query, permissions and per-feature data hooks

Preset: `react-library` (React, no DOM, no fetch). See [docs/architecture/02-monorepo-structure.md](../../docs/architecture/02-monorepo-structure.md).

## Wiring (composition root)

```tsx
const queryClient = createQueryClient();
<QueryClientProvider client={queryClient}>
  <ServicesProvider createServicesForMode={buildServices} storage={storage} initialMode="demo">
    <ServicesGate fallback={<Spinner />} errorFallback={(e, retry) => …}>
      <App />
    </ServicesGate>
  </ServicesProvider>
</QueryClientProvider>;
```

`useSession()` gives `{ mode, status, user, restore, loginAsPersona, login, logout, switchMode }`.

## Adding hooks for a feature (feature agents)

Edit only `src/features/<feature>/` (`keys.ts`, `queries.ts`, `mutations.ts`). The root
`index.ts` already re-exports every feature. Always use `useAppQuery` / `useAppMutation`:
they add the mode prefix, the current services and `AppError` typing.

```ts
// queries.ts
export function useEmployees(params: EmployeeListQuery) {
  return useAppQuery({
    queryKey: (mode) => employeeKeys.list(mode, params),
    queryFn: (services) => services.employees.list(params),
    placeholderData: keepPreviousData,
  });
}

// mutations.ts
export function useUpdateEmployee() {
  return useAppMutation({
    mutationFn: (services, { id, input }: { id: EmployeeId; input: UpdateEmployeeInput }) =>
      services.employees.update(id, input),
    invalidate: ({ mode, variables }) => [
      employeeKeys.lists(mode),
      employeeKeys.detail(mode, variables.id),
    ],
  });
}
```

Invalidate other features through their keys (`import { dashboardKeys } from '../dashboards/keys'`).
Export names must be unique across features (they share the root barrel).
