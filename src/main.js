import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router/index.js'
import './styles/main.css'
// 모양 다듬기(2026-12-07): main.css 위에 덮어쓴다. 이 줄을 지우면 다듬기 전 모양으로 돌아간다
import './styles/refresh.css'

createApp(App).use(createPinia()).use(router).mount('#app')
