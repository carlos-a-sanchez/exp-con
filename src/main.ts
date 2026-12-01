import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import vuetify from './plugins/vuetify'
import { createAppRouter } from './router'
import { setAuthService, useAuthStore } from './stores/auth'
import { createFirebaseAuthService } from './services/firebaseAuthService'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(vuetify)

setAuthService(createFirebaseAuthService())
useAuthStore(pinia).init()

app.use(createAppRouter())
app.mount('#app')
