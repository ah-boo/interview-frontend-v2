import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 목업 빌드(npm run build:mockup): 스크립트·스타일·글꼴을 HTML 한 파일에 넣어 저장소 맨 위에 둔다.
// 서버 없이 파일을 더블클릭해 열 수 있어야 하므로 바깥 파일을 하나도 참조하지 않는다.
// 개발팀 interview-frontend 의 vite.config.js 와 같은 방식이다(주차별 목업 부분만 뺐다).
const MOCKUP_FILE = 'dsinterview-mockup-design.html'

function singleFile(fileName) {
  return {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName.endsWith('.html'))
      if (!html) return
      let out = String(html.source).replace(/<link rel="icon"[^>]*>\s*/, '')
      for (const f of Object.values(bundle)) {
        if (f === html) continue
        const name = f.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        if (f.type === 'chunk') {
          const tag = new RegExp(`<script[^>]*src="[^"]*${name}"[^>]*></script>`)
          // 화면을 한 덩어리로 합치면 Vite가 미리 불러올 목록의 자리 표시를 못 채운다. 목록이 없다고 알려 준다.
          const code = f.code.replace(/"__VITE_PRELOAD__"/g, 'void 0').replace(/<\/script/g, '<\\/script')
          out = out.replace(tag, () => `<script type="module">\n${code}\n</script>`)
        } else if (f.fileName.endsWith('.css')) {
          const tag = new RegExp(`<link[^>]*href="[^"]*${name}"[^>]*>`)
          out = out.replace(tag, () => `<style>\n${f.source}\n</style>`)
        }
        delete bundle[f.fileName]
      }
      html.source = out
      html.fileName = fileName
    },
  }
}

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo'
  return {
    plugins: [vue(), demo && singleFile(MOCKUP_FILE)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // 이 작업 폴더의 node_modules 는 interview-frontend-v2 의 것을 이어 쓴다. 개발 서버가 그 폴더의 글꼴 파일을 내줄 수 있게 한다
    server: { port: 5173, fs: { allow: ['..'] } },
    ...(demo && {
      base: './',
      publicDir: false,
      build: {
        // 저장소 맨 위(frontend 의 한 칸 위)에 파일 하나만 쓴다. 다른 파일은 지우지 않는다.
        outDir: fileURLToPath(new URL('..', import.meta.url)),
        emptyOutDir: false,
        cssCodeSplit: false,
        assetsInlineLimit: 100 * 1024 * 1024,
        rollupOptions: { output: { inlineDynamicImports: true } },
      },
    }),
  }
})
