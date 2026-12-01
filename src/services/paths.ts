import { useAuthStore } from '@/stores/auth'

export function userPath(uid: string | null | undefined, ...segments: string[]): string {
  if (!uid) throw new Error('Cannot build a user path without an authenticated uid')
  return ['users', uid, ...segments].join('/')
}

export function useUserPaths() {
  const auth = useAuthStore()
  return { path: (...segments: string[]) => userPath(auth.uid, ...segments) }
}
