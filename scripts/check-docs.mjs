// 문서에 적힌 파일 이름이 실제로 있는지 확인한다(npm run check:docs). 의존성 없이 Node 만으로 돈다.
//
// 왜 있나: AI 코딩 도구(OpenCode)는 AGENTS.md 와 .opencode/skills 의 글을 그대로 따른다.
// 문서에 없는 파일 이름이 남아 있으면 그 파일을 찾아 헤매거나 예전 방식으로 만든다.
//
// 보는 문서: AGENTS.md, README.md, .opencode/skills/*/SKILL.md, docs/*.md
//   (docs/licenses.md 와 docs/contract/ 는 보지 않는다)
// 보는 것: 백틱(`) 안의 글 가운데 .vue .js .mjs .css .json .yml .html 로 끝나는 파일 경로.
//   - < > * { 나 빈칸, 한글이 든 것은 경로가 아니라 예시이므로 건너뛴다.
//   - 다른 레포의 경로(OTHER_REPOS 로 시작하는 것)는 건너뛴다.
//   - 경로는 저장소 맨 위, src/, src/features/, src/components/, docs/, 그 문서가 있는 폴더 순서로 찾는다. @/x 는 src/x 다.
//   - / 가 없는 이름(예: RoomPage.vue)은 저장소 어디에든 그 이름의 파일이 있으면 통과한다.
// 없는 것이 있으면 "문서:줄번호  경로"를 한 줄씩 적고 1로 끝난다. 문서를 고쳐서 통과시킨다(이 파일의 규칙을 늦추지 않는다).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 일부러 이 저장소 밖의 파일이나 예시를 가리키는 것. 될 수 있는 대로 짧게 두고, 줄마다 까닭을 적는다.
const ALLOW = [
  'dsinterview-mockup-v2.html', // npm run build:mockup 이 만드는 파일. 이 저장소의 한 칸 위 폴더에 생긴다(vite.config.js)
]

// 다른 레포(백엔드 · Agent · 공통 문서)의 경로는 여기서 확인할 수 없다
const OTHER_REPOS = ['interview-backend', 'interview-agent', 'docs-v2', 'app/', 'src/main/']

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const EXT = /\.(vue|js|mjs|css|json|yml|html)$/
const SKIP_DIR = (name) => name === 'node_modules' || name === '.git' || name.startsWith('dist')

const isFile = (p) => existsSync(p) && statSync(p).isFile()
const mdIn = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => join(dir, f)) : [])

// 확인할 문서
const skillsDir = join(ROOT, '.opencode', 'skills')
const docs = [
  join(ROOT, 'AGENTS.md'),
  join(ROOT, 'README.md'),
  ...(existsSync(skillsDir) ? readdirSync(skillsDir).map((d) => join(skillsDir, d, 'SKILL.md')) : []),
  ...mdIn(join(ROOT, 'docs')).filter((p) => !p.endsWith('licenses.md')),
].filter(isFile)

// 저장소 안의 모든 파일 이름(/ 가 없는 이름을 찾을 때 쓴다)
const names = new Set()
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!SKIP_DIR(e.name)) walk(join(dir, e.name))
    } else names.add(e.name)
  }
}
walk(ROOT)

const looksLikePath = (t) => EXT.test(t) && !/[<>*{\s]/.test(t) && !/[^\x00-\x7F]/.test(t)

function exists(token, docDir) {
  if (ALLOW.includes(token)) return true
  let t = token.replace(/^\.\//, '')
  if (t.startsWith('@/')) t = `src/${t.slice(2)}`
  if (!t.includes('/')) return names.has(t)
  return [ROOT, join(ROOT, 'src'), join(ROOT, 'src', 'features'), join(ROOT, 'src', 'components'), join(ROOT, 'docs'), docDir].some((base) => isFile(join(base, t)))
}

const misses = []
let checked = 0
for (const doc of docs) {
  const name = relative(ROOT, doc).split('\\').join('/')
  let fenced = false
  readFileSync(doc, 'utf8').split(/\r?\n/).forEach((line, i) => {
    // ``` 로 감싼 코드 덩어리는 건너뛴다
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      return
    }
    if (fenced) return
    for (const m of line.matchAll(/`([^`]+)`/g)) {
      const token = m[1]
      if (!looksLikePath(token) || OTHER_REPOS.some((p) => token.startsWith(p))) continue
      checked += 1
      if (!exists(token, dirname(doc))) misses.push(`${name}:${i + 1}  ${token}`)
    }
  })
}

if (misses.length) {
  misses.forEach((m) => console.log(m))
  console.log(`\n문서에 적힌 파일 ${misses.length}개가 없습니다. 문서의 파일 이름을 지금 코드에 맞게 고쳐 주세요.`)
  process.exit(1)
}
console.log(`문서 확인 OK: 문서 ${docs.length}개에 적힌 파일 경로 ${checked}개가 모두 있습니다.`)
