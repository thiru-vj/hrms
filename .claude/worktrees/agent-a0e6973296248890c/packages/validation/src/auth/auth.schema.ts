import { z } from 'zod';
import { MESSAGES, emailSchema, requiredText } from '../common/primitives';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * A small sample of the most common long passwords. The server checks a full breached list
 * (doc 06 §4); this only gives early feedback.
 */
const COMMON_PASSWORDS = new Set([
  'password1234',
  'password12345',
  'password123456',
  '123456789012',
  '1234567890123',
  'qwertyuiop12',
  'qwerty123456',
  'iloveyou1234',
  'administrator',
  'letmein12345',
  'welcome12345',
  'changeme1234',
]);

/** Doc 06 policy: 12–128 characters, not a common password, no composition rules (NIST 800-63B). */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`)
  .refine((p) => !COMMON_PASSWORDS.has(p.toLowerCase()), 'This password is too common.')
  .refine((p) => new Set(p).size > 2, 'This password is too repetitive.');

/** Workspace = organization slug. */
export const workspaceSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, MESSAGES.required)
  .max(63, 'At most 63 characters.')
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'Use lowercase letters, digits and dashes.');

/** Live login (doc 08 `/login`). The password is not policy-checked at login. */
export const liveLoginSchema = z.object({
  workspace: workspaceSchema,
  email: emailSchema,
  password: z.string().min(1, MESSAGES.required),
});

export const forgotPasswordSchema = z.object({
  workspace: workspaceSchema,
  email: emailSchema,
});

/** Reset form; submit `{ token, newPassword }`. */
export const resetPasswordSchema = z
  .object({
    token: requiredText(512),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    error: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

/** Change-password form; submit `{ currentPassword, newPassword }`. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, MESSAGES.required),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    error: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    error: 'Choose a password different from the current one.',
    path: ['newPassword'],
  });

export type LiveLoginForm = z.input<typeof liveLoginSchema>;
export type ForgotPasswordForm = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordForm = z.input<typeof resetPasswordSchema>;
export type ChangePasswordForm = z.input<typeof changePasswordSchema>;
