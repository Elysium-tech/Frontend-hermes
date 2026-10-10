import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/700.css'
import './app/globals.css'
import App from './app/App.vue'
import { router } from './router'
import { useAuthStore } from '@/features/auth/state/useAuthStore'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

// Restaura a sessão antes do primeiro render: refresh em rota protegida
// encontra user resolvido (ou ausente) em vez de cair no guard com user null.
const auth = useAuthStore(pinia)
await auth.init()

app.use(router)
await router.isReady()
app.mount('#app')
