import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import vuetify from './plugins/vuetify'
import { createAppRouter } from './router'
import { setAuthService, useAuthStore } from './stores/auth'
import { createFirebaseAuthService } from './services/firebaseAuthService'
import { setCategoryService, useCategoriesStore } from './stores/categories'
import { createFirebaseCategoryService } from './services/firebaseCategoryService'
import { setBudgetTemplateService, useBudgetTemplatesStore } from './stores/budgetTemplates'
import { createFirebaseBudgetTemplateService } from './services/firebaseBudgetTemplateService'
import { setMonthlyBudgetService, useMonthlyBudgetsStore } from './stores/monthlyBudgets'
import { createFirebaseMonthlyBudgetService } from './services/firebaseMonthlyBudgetService'
import { setCreditCardService, useCreditCardsStore } from './stores/creditCards'
import { createFirebaseCreditCardService } from './services/firebaseCreditCardService'
import { setReceiptService } from './stores/receipts'
import { callableFor, createFirebaseReceiptService } from './services/firebaseReceiptService'
import { setExpenseApprovalService, setExpenseDraftService, useDraftsStore } from './stores/drafts'
import { createFirebaseExpenseApprovalService } from './services/firebaseExpenseApprovalService'
import { createFirebaseExpenseDraftService } from './services/firebaseExpenseDraftService'
import { setInstallmentPlanService, setInstallmentProcessingService } from './stores/installmentPlans'
import { setInstallmentPaymentService } from './stores/installmentPayments'
import { createFirebaseInstallmentPaymentService } from './services/firebaseInstallmentPaymentService'
import { createFirebaseInstallmentPlanService } from './services/firebaseInstallmentPlanService'
import { createFirebaseInstallmentProcessingService } from './services/firebaseInstallmentProcessingService'
import { setCardStatementsService } from './stores/cardStatements'
import { createFirebaseCardStatementsService } from './services/firebaseCardStatementsService'
import { setCardChargesService } from './stores/cardCharges'
import { createFirebaseCardChargesService } from './services/firebaseCardChargesService'
import { setExpenseListService, useExpensesStore } from './stores/expenses'
import { createFirebaseExpenseListService } from './services/firebaseExpenseListService'
import { db, functions, storage } from './firebase'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(vuetify)

setAuthService(createFirebaseAuthService())
useAuthStore(pinia).init()

setCategoryService(createFirebaseCategoryService(db))
useCategoriesStore(pinia).init()

setBudgetTemplateService(createFirebaseBudgetTemplateService(db))
useBudgetTemplatesStore(pinia).init()

setMonthlyBudgetService(createFirebaseMonthlyBudgetService(db))
useMonthlyBudgetsStore(pinia).init()

setCreditCardService(createFirebaseCreditCardService(db))
useCreditCardsStore(pinia).init()

setReceiptService(createFirebaseReceiptService(storage, callableFor(functions)))

setExpenseDraftService(createFirebaseExpenseDraftService(db, storage))
setExpenseApprovalService(createFirebaseExpenseApprovalService(db))
useDraftsStore(pinia).init()

setExpenseListService(createFirebaseExpenseListService(db))
useExpensesStore(pinia).init()

setCardChargesService(createFirebaseCardChargesService(db))
setCardStatementsService(createFirebaseCardStatementsService(db))

setInstallmentPlanService(createFirebaseInstallmentPlanService(db))
setInstallmentPaymentService(createFirebaseInstallmentPaymentService(db))
setInstallmentProcessingService(createFirebaseInstallmentProcessingService(db))

app.use(createAppRouter())
app.mount('#app')
