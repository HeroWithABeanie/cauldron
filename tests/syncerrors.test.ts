import { describe, it, expect } from 'vitest';
import { authErrorMessage, errorMessage, isOfflineError, offlineError, refreshErrorMessage } from '../src/syncerrors';

describe('authErrorMessage', () => {
  it('keeps credential failures generic', () => {
    for (const code of ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/user-not-found', 'auth/wrong-password']) {
      expect(authErrorMessage({ code })).toBe('Sign-in failed. Check your email and password.');
    }
  });
  it('explains invalid email addresses', () => {
    expect(authErrorMessage({ code: 'auth/invalid-email' })).toBe('Enter a valid email address.');
  });
  it('explains disabled accounts', () => {
    expect(authErrorMessage({ code: 'auth/user-disabled' })).toBe('This account has been disabled.');
  });
  it('explains rate limits', () => {
    expect(authErrorMessage({ code: 'auth/too-many-requests' })).toBe('Too many sign-in attempts. Try again later.');
  });
  it('explains network failures', () => {
    expect(authErrorMessage({ code: 'auth/network-request-failed' })).toBe('Cannot sign in while offline. Check your connection and try again.');
  });
  it('uses a fallback for unknown errors', () => {
    expect(authErrorMessage(new Error('unknown'))).toBe('Sign-in failed. Please try again.');
  });
});

describe('errorMessage', () => {
  it('uses the error code first', () => expect(errorMessage({ code: 'permission-denied', message: 'denied' })).toBe('permission-denied'));
  it('uses the message when there is no code', () => expect(errorMessage(new Error('denied'))).toBe('denied'));
  it('handles string and unknown errors', () => {
    expect(errorMessage('denied')).toBe('denied');
    expect(errorMessage(null)).toBe('Unknown error');
  });
});

describe('isOfflineError', () => {
  it('recognizes explicit offline and unavailable errors', () => {
    expect(isOfflineError({ offline: true })).toBe(true);
    expect(isOfflineError({ code: 'unavailable' })).toBe(true);
    expect(isOfflineError({ code: 'network-request-failed' })).toBe(true);
  });
  it('does not classify permission failures as offline', () => {
    expect(isOfflineError({ code: 'permission-denied' })).toBe(false);
  });
});

describe('offlineError', () => {
  it('creates an Error that is recognized as offline', () => {
    const e = offlineError();
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe('offline');
    expect(isOfflineError(e)).toBe(true);
  });
  it('produces the offline refresh caption', () => {
    expect(refreshErrorMessage(offlineError())).toBe('Offline · showing saved copy');
  });
});

describe('refreshErrorMessage', () => {
  it('distinguishes offline and sync failures', () => {
    expect(refreshErrorMessage({ offline: true })).toBe('Offline · showing saved copy');
    expect(refreshErrorMessage({ code: 'permission-denied' })).toBe('Sync problem · showing saved copy');
  });
});
