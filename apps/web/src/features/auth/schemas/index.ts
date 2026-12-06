/**
 * Form schemas of the auth pages. The rules live in `@hrms/validation` (shared with mobile
 * and the services); this feature only re-exports what its forms use.
 */
export { forgotPasswordSchema, liveLoginSchema, resetPasswordSchema } from '@hrms/validation';
export type {
  ForgotPasswordForm as ForgotPasswordValues,
  LiveLoginForm as LiveLoginValues,
  ResetPasswordForm as ResetPasswordValues,
} from '@hrms/validation';
