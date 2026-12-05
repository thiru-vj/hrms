import { z } from 'zod';
import {
  addressSchema,
  emergencyContactSchema,
  optionalEmailSchema,
  optionalPhoneSchema,
  versionSchema,
} from '../common/primitives';

/**
 * Self-service profile edit (B12). Only the allow-listed fields; anything else is stripped
 * here and rejected by the adapter. Output = `UpdateProfileInput`.
 */
export const profileUpdateSchema = z.object({
  phone: optionalPhoneSchema,
  personalEmail: optionalEmailSchema,
  address: addressSchema.nullable(),
  emergencyContact: emergencyContactSchema.nullable(),
  version: versionSchema,
});

export type ProfileUpdateForm = z.input<typeof profileUpdateSchema>;
