import type { CreateHolidayInput, HolidayService } from '@hrms/data-access';
import { asHolidayId } from '@hrms/domain';
import type { Holiday, HolidayId, IsoDate } from '@hrms/domain';
import { compareIsoDates, formatDate, isIsoDate } from '@hrms/shared-utils';
import type { MockContext } from '../context';
import { mockErrors } from '../engine/errors';

const byDate = (a: Holiday, b: Holiday): number => compareIsoDates(a.date, b.date);

/**
 * `holidays` in demo mode (B17). Every signed-in user reads; writes need `holiday:manage`.
 * Leave previews (B20) and attendance read the same `holidays` table, so a change here
 * immediately affects leave day counts.
 *
 * Rules: one holiday per date (`date` field error); creating a holiday today or later
 * announces it to every active user (`HOLIDAY_ANNOUNCED`).
 */
export function createHolidayService(ctx: MockContext): HolidayService {
  const labelOf = (h: Pick<Holiday, 'date' | 'name'>) => `${h.date} · ${h.name}`;

  const fieldsOf = (input: CreateHolidayInput, selfId: HolidayId | null) => {
    const date = input.date.trim();
    if (!isIsoDate(date)) throw mockErrors.validation('date', 'Enter a valid date (YYYY-MM-DD).');
    const name = input.name.trim();
    if (name === '') throw mockErrors.validation('name', 'This field is required.', 'required');
    const clash = ctx.db.get('holidays').find((h) => h.id !== selfId && h.date === date);
    if (clash) {
      throw mockErrors.validation('date', `${clash.name} is already on this date.`, 'taken');
    }
    return {
      date,
      name,
      type: input.type,
      description: input.description?.trim() ? input.description.trim() : null,
    };
  };

  return {
    list(query) {
      ctx.requireActor();
      const prefix = `${String(query.year).padStart(4, '0')}-`;
      return Promise.resolve(
        ctx.db
          .get('holidays')
          .filter(
            (h) => h.date.startsWith(prefix) && (query.type === undefined || h.type === query.type),
          )
          .sort(byDate),
      );
    },

    range(from: IsoDate, to: IsoDate) {
      ctx.requireActor();
      if (!isIsoDate(from) || !isIsoDate(to) || compareIsoDates(from, to) > 0) {
        return Promise.reject(mockErrors.of('INVALID_DATE_RANGE'));
      }
      return Promise.resolve(
        ctx.db
          .get('holidays')
          .filter((h) => compareIsoDates(h.date, from) >= 0 && compareIsoDates(h.date, to) <= 0)
          .sort(byDate),
      );
    },

    get(id) {
      ctx.requireActor();
      return Promise.resolve(ctx.db.getById('holidays', id));
    },

    create(input) {
      ctx.requirePermission('holiday:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const row = ctx.db.insert('holidays', {
            id: asHolidayId(ctx.ids.next('hol')),
            ...fieldsOf(input, null),
            version: 1,
          });
          ctx.audit({
            action: 'HOLIDAY_CREATED',
            entityType: 'HOLIDAY',
            entityId: row.id,
            entityLabel: labelOf(row),
            after: row,
          });
          if (compareIsoDates(row.date, ctx.clock.today()) >= 0) {
            const recipients = ctx.db
              .get('users')
              .filter((u) => u.status === 'ACTIVE')
              .map((u) => u.id);
            ctx.notify(recipients, {
              type: 'HOLIDAY_ANNOUNCED',
              title: `New holiday: ${row.name}`,
              body: `${row.name} on ${formatDate(row.date, { style: 'full' })} is now a ${
                row.type === 'OPTIONAL' ? 'optional' : 'company'
              } holiday.`,
              link: { entityType: 'HOLIDAY', entityId: row.id },
            });
          }
          return row;
        }),
      );
    },

    update(id, input) {
      ctx.requirePermission('holiday:manage');
      return Promise.resolve(
        ctx.transaction(() => {
          const before = ctx.db.getById('holidays', id);
          const after = ctx.db.update('holidays', id, fieldsOf(input, id), {
            expectedVersion: input.version,
          });
          ctx.audit({
            action: 'HOLIDAY_UPDATED',
            entityType: 'HOLIDAY',
            entityId: id,
            entityLabel: labelOf(after),
            before,
            after,
          });
          return after;
        }),
      );
    },

    delete(id) {
      ctx.requirePermission('holiday:manage');
      ctx.transaction(() => {
        const before = ctx.db.remove('holidays', id);
        ctx.audit({
          action: 'HOLIDAY_DELETED',
          entityType: 'HOLIDAY',
          entityId: id,
          entityLabel: labelOf(before),
          before,
        });
      });
      return Promise.resolve();
    },
  };
}
