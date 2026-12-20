export interface ErrorLike {
  code?: unknown;
  message?: unknown;
  offline?: unknown;
}

const offlineCodes = new Set(['unavailable', 'deadline-exceeded', 'network-request-failed']);

function asError(error: unknown): ErrorLike {
  return error !== null && typeof error === 'object' ? error as ErrorLike : {};
}

export function errorCode(error: unknown): string | undefined {
  const code = asError(error).code;
  return typeof code === 'string' && code ? code : undefined;
}

export function errorMessage(error: unknown): string {
  const e = asError(error);
  if (typeof e.code === 'string' && e.code) return e.code;
  if (typeof e.message === 'string' && e.message) return e.message;
  if (typeof error === 'string' && error) return error;
  return 'Unknown error';
}

export function isOfflineError(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false;
  const e = error as ErrorLike;
  return e.offline === true || (typeof e.code === 'string' && offlineCodes.has(e.code));
}

export function offlineError(): Error & { offline: true } {
  const e = new Error('offline') as Error & { offline: true };
  e.offline = true;
  return e;
}

export function authErrorMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Try again later.';
    case 'auth/network-request-failed':
      return 'Cannot sign in while offline. Check your connection and try again.';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Sign-in failed. Check your email and password.';
    default:
      return 'Sign-in failed. Please try again.';
  }
}

export function refreshErrorMessage(error: unknown): string {
  return isOfflineError(error) ? 'Offline · showing saved copy' : 'Sync problem · showing saved copy';
}
