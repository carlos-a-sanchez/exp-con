import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { public: true } },
      {
        path: '/',
        component: () => import('@/components/AppShell.vue'),
        children: [
          { path: '', redirect: { name: 'dashboard' } },
          { path: 'dashboard', name: 'dashboard', component: () => import('@/views/DashboardView.vue') },
          { path: 'scan', name: 'scan', component: () => import('@/views/ScanTicketView.vue') },
          { path: 'drafts', name: 'drafts', component: () => import('@/views/DraftsView.vue') },
          { path: 'drafts/:expenseId', name: 'draft-review', component: () => import('@/views/DraftReviewView.vue') },
          { path: 'expenses', name: 'expenses', component: () => import('@/views/ExpensesView.vue') },
          { path: 'expenses/:expenseId', name: 'expense-detail', component: () => import('@/views/ExpenseDetailView.vue') },
          { path: 'cards', name: 'cards', component: () => import('@/views/CardsView.vue') },
          { path: 'cards/:cardId/charges', name: 'card-charges', component: () => import('@/views/CardChargesView.vue') },
          { path: 'cards/:cardId/installments', name: 'installment-plans', component: () => import('@/views/InstallmentPlansView.vue') },
          { path: 'budgets', name: 'budgets', component: () => import('@/views/BudgetsView.vue') },
          { path: 'budgets/:month', name: 'budget-detail', component: () => import('@/views/BudgetDetailView.vue') },
          { path: 'categories', name: 'categories', component: () => import('@/views/CategoriesView.vue') },
          { path: 'templates', name: 'templates', component: () => import('@/views/TemplatesView.vue') },
          { path: ':pathMatch(.*)*', name: 'not-found', redirect: { name: 'dashboard' } },
        ],
      },
    ],
  })

  router.beforeEach(async (to) => {
    const auth = useAuthStore()
    await auth.whenReady
    if (!to.meta.public && !auth.isAuthenticated) {
      return { name: 'login', query: { redirect: (to.redirectedFrom ?? to).fullPath } }
    }
    if (to.name === 'login' && auth.isAuthenticated) return { name: 'dashboard' }
  })

  return router
}
