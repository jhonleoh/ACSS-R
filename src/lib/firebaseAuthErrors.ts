const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/cancelled-popup-request': 'Google sign-in was canceled.',
  'auth/email-already-in-use': 'This email is already in use. Try logging in instead.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/invalid-login-credentials': 'Incorrect email or password.',
  'auth/missing-email': 'Please enter your email address.',
  'auth/missing-password': 'Please enter your password.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-blocked': 'Allow popups, then try Google sign-in again.',
  'auth/popup-closed-by-user': 'Google sign-in was canceled.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/user-disabled': 'This account is disabled. Contact support.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
};

const GENERIC_FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  aborted: 'Request was interrupted. Please try again.',
  'already-exists': 'This record already exists.',
  cancelled: 'Request was canceled.',
  'deadline-exceeded': 'Request timed out. Please try again.',
  'failed-precondition': 'This action cannot be completed right now.',
  'not-found': 'Requested data was not found.',
  'object-not-found': 'Requested file was not found.',
  'permission-denied': 'You do not have permission to do that.',
  'quota-exceeded': 'Service quota reached. Please try again later.',
  'resource-exhausted': 'Service limit reached. Please try again later.',
  unauthenticated: 'Please sign in and try again.',
  unavailable: 'Service is temporarily unavailable. Please try again.',
  unauthorized: 'You do not have permission to do that.',
};

type ErrorLike = {
  code?: unknown;
  message?: unknown;
};

function asErrorLike(error: unknown): ErrorLike | null {
  return error && typeof error === 'object' ? (error as ErrorLike) : null;
}

function normalizeErrorCode(rawCode: string): string {
  const code = rawCode.trim().toLowerCase();
  if (!code) return '';
  if (code.startsWith('auth/')) return code;
  const slashIndex = code.indexOf('/');
  return slashIndex >= 0 ? code.slice(slashIndex + 1) : code;
}

function extractFirebaseCode(error: unknown): string | null {
  const maybeError = asErrorLike(error);
  if (!maybeError) return null;

  if (typeof maybeError.code === 'string') {
    const normalized = normalizeErrorCode(maybeError.code);
    if (normalized) return normalized;
  }

  if (typeof maybeError.message === 'string' && /firebase/i.test(maybeError.message)) {
    // Firebase errors often include codes as "(auth/invalid-credential)" or "(permission-denied)".
    const match = maybeError.message.match(/\(([a-z0-9-]+(?:\/[a-z0-9-]+)?)\)/i);
    if (match?.[1]) {
      const normalized = normalizeErrorCode(match[1]);
      if (normalized) return normalized;
    }
  }

  return null;
}

export function friendlyErrorMessage(error: unknown, fallback: string): string {
  const code = extractFirebaseCode(error);
  if (code) {
    return AUTH_ERROR_MESSAGES[code] ?? GENERIC_FIREBASE_ERROR_MESSAGES[code] ?? fallback;
  }

  const maybeError = asErrorLike(error);
  const message = typeof maybeError?.message === 'string' ? maybeError.message.trim() : '';
  if (message && !message.startsWith('Firebase:')) {
    return message;
  }

  return fallback;
}

export function logFriendlyError(context: string, error: unknown) {
  const code = extractFirebaseCode(error);
  if (code) {
    console.error(`[${context}] failed (${code})`, error);
    return;
  }
  console.error(`[${context}] failed`, error);
}
