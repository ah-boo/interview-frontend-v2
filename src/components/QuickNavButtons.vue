<script setup>
// 위쪽 줄의 단추 둘: 빠른 이동 창 열기, 설명 보기 / 숨기기 (2026-12-07 사용자 요청. 공통 문서 레포 32번의 목업에서 옮김).
// 창과 단축키는 QuickNav.vue 가 맡는다. 여기는 단추만 그린다. 좁은 화면(1024px 아래)에서는 단추를 숨기고 단축키만 남긴다.
import { Search } from 'lucide-vue-next'
import { useUi } from '@/stores/ui.js'

const ui = useUi()
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
</script>

<template>
  <div class="hidden items-center gap-1.5 lg:flex">
    <button type="button" class="btn btn-sm gap-1.5 text-sub" aria-haspopup="dialog" @click="ui.quickNav = true">
      <Search :size="14" />빠른 이동<kbd class="kbd">{{ isMac ? '⌘' : 'Ctrl' }} K</kbd>
    </button>
    <button type="button" class="btn btn-sm gap-1.5" :class="ui.help ? 'border-ink bg-sunken text-ink' : 'text-sub'" :aria-pressed="ui.help" title="화면마다 있는 긴 안내문을 펴거나 접습니다" @click="ui.toggleHelp()">
      {{ ui.help ? '설명 숨기기' : '설명 보기' }}<kbd class="kbd">?</kbd>
    </button>
  </div>
</template>
