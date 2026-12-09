import type { Category } from '@shared/types'

export type CategoryItem = Category & { id: string }
export type CategoryInput = Pick<Category, 'name' | 'icon' | 'color'> & { isInstallment?: boolean }

export interface CategoryService {
  subscribe(uid: string, onData: (items: CategoryItem[]) => void, onError: (e: unknown) => void): () => void
  create(uid: string, input: CategoryInput): Promise<string>
  update(uid: string, id: string, patch: Partial<CategoryInput>): Promise<void>
  deactivate(uid: string, id: string): Promise<void>
}
