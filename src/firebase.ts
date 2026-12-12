import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectStorageEmulator, getStorage } from 'firebase/storage'
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions'
import { connectEmulators, readFirebaseConfig, readFirestoreDatabaseId } from '@/config/env'

const env = import.meta.env
const app = initializeApp(readFirebaseConfig(env))

export const auth = getAuth(app)
const databaseId = readFirestoreDatabaseId(env)
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app)
export const storage = getStorage(app)
export const functions = getFunctions(app)

connectEmulators(env, {
  auth: () => connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }),
  firestore: () => connectFirestoreEmulator(db, '127.0.0.1', 8080),
  storage: () => connectStorageEmulator(storage, '127.0.0.1', 9199),
  functions: () => connectFunctionsEmulator(functions, '127.0.0.1', 5001),
})
