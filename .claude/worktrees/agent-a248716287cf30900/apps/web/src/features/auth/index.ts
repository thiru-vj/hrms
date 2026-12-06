/** Public surface of the auth feature (login, mode selection, password reset). */
export { LoginScreen } from './components/LoginScreen';
export type { LoginScreenProps } from './components/LoginScreen';
export { ModeSelector } from './components/ModeSelector';
export type { ModeSelectorProps } from './components/ModeSelector';
export { DemoPersonaPicker } from './components/DemoPersonaPicker';
export { LiveLoginForm } from './components/LiveLoginForm';
export { ForgotPasswordForm } from './components/ForgotPasswordForm';
export { ResetPasswordForm } from './components/ResetPasswordForm';
export { GuestOnly } from './components/GuestOnly';
export { useAuthRedirect, useLoginFlow } from './hooks/useLoginFlow';
export type { AuthRedirect, LoginFlow } from './hooks/useLoginFlow';
