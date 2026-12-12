export interface EnvFlags {
  DEV?: boolean
  VITE_USE_EMULATORS?: string
  VITE_FIREBASE_API_KEY?: string
  VITE_FIREBASE_AUTH_DOMAIN?: string
  VITE_FIREBASE_PROJECT_ID?: string
  VITE_FIREBASE_STORAGE_BUCKET?: string
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  VITE_FIREBASE_APP_ID?: string
  VITE_FIRESTORE_DATABASE_ID?: string
}

export interface EmulatorConnectors {
  auth(): void
  firestore(): void
  storage(): void
  functions(): void
}

export const shouldUseEmulators = (env: EnvFlags): boolean =>
  env.VITE_USE_EMULATORS ? env.VITE_USE_EMULATORS === 'true' : !!env.DEV

export function connectEmulators(env: EnvFlags, connectors: EmulatorConnectors): void {
  if (!shouldUseEmulators(env)) return
  connectors.auth()
  connectors.firestore()
  connectors.storage()
  connectors.functions()
}

export const readFirestoreDatabaseId = (env: EnvFlags): string | undefined =>
  shouldUseEmulators(env) ? undefined : env.VITE_FIRESTORE_DATABASE_ID || undefined

export function readFirebaseConfig(env: EnvFlags) {
  const demo = shouldUseEmulators(env)
  return {
    apiKey: env.VITE_FIREBASE_API_KEY || (demo ? 'demo-api-key' : undefined),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || (demo ? 'localhost' : undefined),
    projectId: env.VITE_FIREBASE_PROJECT_ID || (demo ? 'demo-exp-con' : undefined),
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || (demo ? 'demo-exp-con.appspot.com' : undefined),
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  }
}
