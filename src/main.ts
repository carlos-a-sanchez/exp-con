import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import vuetify from './plugins/vuetify'
import { createAppRouter } from './router'
import { setAuthService, useAuthStore } from './stores/auth'
import { createFirebaseAuthService } from './services/firebaseAuthService'
import { setCategoryService, useCategoriesStore } from './stores/categories'
import { createFirebaseCategoryService } from './services/firebaseCategoryService'
import { db } from './firebase'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(vuetify)

setAuthService(createFirebaseAuthService())
useAuthStore(pinia).init()

setCategoryService(createFirebaseCategoryService(db))
useCategoriesStore(pinia).init()

app.use(createAppRouter())
app.mount('#app')
