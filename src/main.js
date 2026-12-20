import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router/index.js'
import './styles/main.css'
// 모양 다듬기(2026-12-07): main.css 위에 덮어쓴다. 이 줄을 지우면 다듬기 전 모양으로 돌아간다
import './styles/refresh.css'
import { startUiScale } from './lib/ui-scale.js'

startUiScale() // 기준 폭(1366px)보다 좁은 창에서는 화면 전체를 비례로 줄인다

createApp(App).use(createPinia()).use(router).mount('#app')
