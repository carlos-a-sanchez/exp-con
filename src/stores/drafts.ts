import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { emptyManualDraft, selectEmptyDrafts, type Draft } from '@/domain/draft'
import { useReceiptsStore } from '@/stores/receipts'
import { useCategoriesStore } from '@/stores/categories'
import type { DraftItem, DraftPatch, ExpenseDraftService } from '@/services/expenseDraftService'
import { ApprovalError, type ExpenseApprovalService } from '@/services/expenseApprovalService'

let service: ExpenseDraftService | null = null
export const setExpenseDraftService = (s: ExpenseDraftService) => { service = s }
const svc = (): ExpenseDraftService => {
  if (!service) throw new Error('ExpenseDraftService not configured')
  return service
}

let approvalService: ExpenseApprovalService | null = null
export const setExpenseApprovalService = (s: ExpenseApprovalService) => { approvalService = s }
const approvalSvc = (): ExpenseApprovalService => {
  if (!approvalService) throw new Error('ExpenseApprovalService not configured')
  return approvalService
}

const SAVE_DELAY_MS = 400
const seconds = (d: DraftItem) => d.createdAt?.seconds ?? Number.MAX_SAFE_INTEGER

export const useDraftsStore = defineStore('drafts', () => {
  const auth = useAuthStore()
  const items = ref<DraftItem[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const draft = ref<DraftItem | null>(null)
  const notFound = ref(false)
  const saveError = ref<string | null>(null)
  const approving = ref(false)
  const approveError = ref<string | null>(null)
  const creating = ref(false)
  const createError = ref<string | null>(null)
  const deleting = ref(false)
  const deleteError = ref<string | null>(null)
  let unsubList: (() => void) | null = null
  let unsubOne: (() => void) | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: Promise<void> = Promise.resolve()
  let openId: string | null = null

  function start() {
    if (unsubList || !auth.uid) return
    loading.value = true
    error.value = null
    unsubList = svc().subscribeDrafts(
      auth.uid,
      (data) => {
        items.value = data.filter((d) => d.status === 'DRAFT').sort((a, b) => seconds(b) - seconds(a))
        loading.value = false
      },
      (e) => {
        if (import.meta.env.DEV) console.error('[drafts]', e)
        items.value = []
        loading.value = false
        error.value = 'Could not load drafts. Please try again.'
      },
    )
  }

  function stop() {
    unsubList?.()
    unsubList = null
    items.value = []
    loading.value = false
    error.value = null
  }

  function init() {
    return watch(() => auth.uid, (uid) => { stop(); if (uid) start() }, { immediate: true })
  }

  const hasPending = () => timer !== null

  function open(id: string) {
    unsubOne?.()
    openId = id
    draft.value = null
    notFound.value = false
    saveError.value = null
    approveError.value = null
    if (!auth.uid) return
    unsubOne = svc().subscribeDraft(
      auth.uid,
      id,
      (doc) => {
        if (!doc || doc.status !== 'DRAFT') {
          draft.value = null
          notFound.value = true
        } else if (!hasPending()) {
          draft.value = doc
          notFound.value = false
        }
      },
      (e) => {
        if (import.meta.env.DEV) console.error('[drafts]', e)
        draft.value = null
        notFound.value = true
      },
    )
  }

  function persist(): Promise<void> {
    const d = draft.value
    if (!d || !auth.uid || !openId) return Promise.resolve()
    const { merchant, date, monthKey, paymentMethod, creditCardId, items: its, totalAmount } = d
    const patch: DraftPatch = { merchant, date, monthKey, paymentMethod, creditCardId, items: its, totalAmount }
    const uid = auth.uid
    const id = openId
    inflight = inflight.then(() => svc().save(uid, id, patch)).then(
      () => { saveError.value = null },
      (e) => {
        if (import.meta.env.DEV) console.error('[drafts]', e)
        saveError.value = 'Could not save your changes. Please try again.'
        error.value = saveError.value
      },
    )
    return inflight
  }

  async function flush() {
    if (timer) {
      clearTimeout(timer)
      timer = null
      await persist()
    } else await inflight
  }

  function edit(fn: (d: Draft) => Draft | null): boolean {
    if (!draft.value) return false
    const next = fn(draft.value)
    if (!next) return false
    draft.value = { ...next, id: draft.value.id }
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { timer = null; void persist() }, SAVE_DELAY_MS)
    return true
  }

  async function close() {
    await flush()
    unsubOne?.()
    unsubOne = null
    openId = null
    draft.value = null
    notFound.value = false
    deleteError.value = null
  }

  async function approve(): Promise<boolean> {
    if (approving.value || !draft.value || !auth.uid || !openId) return false
    const uid = auth.uid
    const id = openId
    approving.value = true
    approveError.value = null
    try {
      await flush()
      if (saveError.value) throw new Error('save failed')
      await approvalSvc().approve(uid, id)
      const receipts = useReceiptsStore()
      if (receipts.result?.expenseId === id) receipts.reset()
      unsubOne?.()
      unsubOne = null
      openId = null
      draft.value = null
      notFound.value = false
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[drafts]', e)
      approveError.value = e instanceof ApprovalError
        ? e.code === 'CATEGORY_MISSING' && e.categoryId
          ? `Category "${useCategoriesStore().resolve(e.categoryId).name}" has no budget for this month; add it to the budget first.`
          : e.code === 'INSTALLMENT_CATEGORY' && e.categoryId
            ? `Category "${useCategoriesStore().resolve(e.categoryId).name}" only accepts installment payments; choose another category.`
            : e.message
        : 'Could not approve the expense. Please try again.'
      return false
    } finally {
      approving.value = false
    }
  }

  async function createManual(): Promise<string | null> {
    if (creating.value || !auth.uid) return null
    creating.value = true
    createError.value = null
    try {
      const t = new Date()
      const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
      return await svc().createManual(auth.uid, emptyManualDraft(today))
    } catch (e) {
      if (import.meta.env.DEV) console.error('[drafts]', e)
      createError.value = 'Could not create the manual expense. Please try again.'
      return null
    } finally {
      creating.value = false
    }
  }

  const DELETE_MSG = 'Could not delete the draft. Please try again.'

  async function remove(id: string): Promise<boolean> {
    if (!auth.uid) return false
    const uid = auth.uid
    const wasOpen = openId === id
    deleting.value = true
    deleteError.value = null
    try {
      if (wasOpen) {
        if (timer) clearTimeout(timer)
        timer = null
        await inflight
        unsubOne?.()
        unsubOne = null
        openId = null
        draft.value = null
        notFound.value = false
      }
      await svc().delete(uid, id)
      const receipts = useReceiptsStore()
      if (receipts.result?.expenseId === id) receipts.reset()
      return true
    } catch (e) {
      if (import.meta.env.DEV) console.error('[drafts]', e)
      deleteError.value = DELETE_MSG
      if (wasOpen) open(id)
      return false
    } finally {
      deleting.value = false
    }
  }

  async function removeEmpty(): Promise<boolean> {
    if (!auth.uid) return false
    const uid = auth.uid
    deleting.value = true
    deleteError.value = null
    try {
      const results = await Promise.allSettled(selectEmptyDrafts(items.value).map((d) => svc().delete(uid, d.id)))
      const failed = results.some((r) => r.status === 'rejected')
      if (failed) deleteError.value = DELETE_MSG
      return !failed
    } finally {
      deleting.value = false
    }
  }

  return { deleting, deleteError, remove, removeEmpty, creating, createError, createManual, items, loading, error, draft, notFound, saveError, approving, approveError, approve, start, stop, init, open, edit, flush, close, imageUrl: (p: string) => svc().getImageUrl(p) }
})
