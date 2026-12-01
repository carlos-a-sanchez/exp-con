import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { auth } from '@/firebase'
import type { AuthService } from './authService'

export const createFirebaseAuthService = (): AuthService => ({
  onAuthStateChanged: (cb) =>
    onAuthStateChanged(auth, (u) =>
      cb(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null),
    ),
  signInWithEmail: async (email, password) => void (await signInWithEmailAndPassword(auth, email, password)),
  register: async (email, password) => void (await createUserWithEmailAndPassword(auth, email, password)),
  signInWithGoogle: async () => void (await signInWithPopup(auth, new GoogleAuthProvider())),
  signOut: () => signOut(auth),
})
