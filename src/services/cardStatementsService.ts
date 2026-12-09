import type { MonthlyStatement } from '@shared/types'

export type CardStatements = Record<string, MonthlyStatement | null>

export interface CardStatementsService {
  subscribe(uid: string, cardIds: string[], monthKey: string, onData: (statements: CardStatements) => void, onError: (e: unknown) => void): () => void
}
