export interface AuthUser {
  uid: string
  email: string | null
  displayName: string | null
}

export interface AuthService {
  onAuthStateChanged(cb: (user: AuthUser | null) => void): () => void
  signInWithEmail(email: string, password: string): Promise<void>
  register(email: string, password: string): Promise<void>
  signInWithGoogle(): Promise<void>
  signOut(): Promise<void>
}

export class AuthError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

export const NON_ERROR_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/user-not-found': 'Invalid email or password.',
  'auth/invalid-email': 'Invalid email or password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password is too weak. Use at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Try again later.',
}

export const errorMessage = (e: unknown): string =>
  MESSAGES[(e as { code?: string })?.code ?? ''] ?? 'Something went wrong. Please try again.'
