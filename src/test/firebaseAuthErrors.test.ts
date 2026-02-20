import { describe, expect, it } from 'vitest';
import { friendlyErrorMessage } from '../lib/firebaseAuthErrors';

describe('friendlyErrorMessage', () => {
  it('maps auth/invalid-credential to a friendly message', () => {
    const error = { code: 'auth/invalid-credential' };
    const result = friendlyErrorMessage(error, 'Something went wrong.');
    expect(result).toBe('Incorrect email or password.');
  });

  it('maps auth/email-already-in-use', () => {
    const error = { code: 'auth/email-already-in-use' };
    const result = friendlyErrorMessage(error, 'fallback');
    expect(result).toBe('This email is already in use. Try logging in instead.');
  });

  it('maps generic Firebase error codes like permission-denied', () => {
    const error = { code: 'firestore/permission-denied' };
    const result = friendlyErrorMessage(error, 'fallback');
    expect(result).toBe('You do not have permission to do that.');
  });

  it('returns fallback when error code is unknown', () => {
    const error = { code: 'auth/some-unknown-code' };
    const result = friendlyErrorMessage(error, 'Custom fallback.');
    expect(result).toBe('Custom fallback.');
  });

  it('extracts code from error message if code property not present', () => {
    const error = { message: 'Firebase: Error (auth/too-many-requests).' };
    const result = friendlyErrorMessage(error, 'fallback');
    expect(result).toBe('Too many attempts. Please wait a moment and try again.');
  });

  it('returns non-Firebase error messages directly', () => {
    const error = { message: 'Network connection lost' };
    const result = friendlyErrorMessage(error, 'fallback');
    expect(result).toBe('Network connection lost');
  });

  it('returns fallback for null error', () => {
    const result = friendlyErrorMessage(null, 'fallback');
    expect(result).toBe('fallback');
  });

  it('returns fallback for plain string error', () => {
    const result = friendlyErrorMessage('some string error', 'fallback');
    expect(result).toBe('fallback');
  });
});
