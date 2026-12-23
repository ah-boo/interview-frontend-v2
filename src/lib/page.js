import { watch } from 'vue'

/**
 * 목록의 줄이 줄면 쪽 번호를 마지막 쪽으로 당긴다. 보던 쪽이 없어지면 빈 목록만 남고, 줄이 없으면 Pager 도 보이지 않아 돌아갈 수 없다.
 * page: 쪽 번호 ref(0부터). total: 지금 줄 수를 돌려주는 함수
 */
export function usePageLimit(page, size, total) {
  watch(total, (n) => {
    const last = Math.max(0, Math.ceil((n || 0) / size) - 1)
    if (page.value > last) page.value = last
  })
}
