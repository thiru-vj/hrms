import type { Address, EmergencyContact } from '@hrms/domain';

/**
 * Address and emergency contact are optional groups: the form always holds their text
 * fields, and a group left completely blank is sent as `null` (any value makes the whole
 * group required, as the validation schemas say).
 */
export interface AddressFormValues {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
}

export interface EmergencyContactFormValues {
  name: string;
  relationship: string;
  phone: string;
}

export const BLANK_ADDRESS: AddressFormValues = {
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  countryCode: '',
};

export const BLANK_EMERGENCY_CONTACT: EmergencyContactFormValues = {
  name: '',
  relationship: '',
  phone: '',
};

export function addressToForm(address: Address | null): AddressFormValues {
  if (!address) return { ...BLANK_ADDRESS };
  return {
    line1: address.line1,
    line2: address.line2 ?? '',
    city: address.city,
    state: address.state ?? '',
    postalCode: address.postalCode ?? '',
    countryCode: address.countryCode,
  };
}

export function emergencyContactToForm(
  contact: EmergencyContact | null,
): EmergencyContactFormValues {
  return contact ? { ...contact } : { ...BLANK_EMERGENCY_CONTACT };
}

function isBlankGroup(group: unknown): boolean {
  return (
    typeof group === 'object' &&
    group !== null &&
    Object.values(group).every((v) => v === null || v === undefined || String(v).trim() === '')
  );
}

/**
 * Zod `preprocess` step for forms: blank optional groups → `null`, `''` selects → `null`.
 * `nullableKeys` lists the select fields whose empty value means "none" (e.g. `gender`).
 */
export function normalizeOptionalGroups(
  values: unknown,
  nullableKeys: readonly string[] = [],
): unknown {
  if (typeof values !== 'object' || values === null) return values;
  const next: Record<string, unknown> = { ...(values as Record<string, unknown>) };
  for (const key of ['address', 'emergencyContact']) {
    if (key in next && isBlankGroup(next[key])) next[key] = null;
  }
  for (const key of nullableKeys) {
    if (next[key] === '') next[key] = null;
  }
  return next;
}
