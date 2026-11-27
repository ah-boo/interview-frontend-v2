// 다른 화면 위에 늘 떠 있는 작은 창을 띄운다(면접 중에 Knox 화면을 보면서도 질문이 가려지지 않게).
// 크롬 · 엣지는 "항상 위 창"(Document Picture-in-Picture)을 쓰고, 그 기능이 없는 브라우저는 일반 팝업 창으로 띄운다.
// 기존 목업(interview-mockup-2026-w53.html)의 "질문 창" 방식과 같다. 화면은 돌려받은 root 안에 <Teleport :to="root"> 로 그린다.
// 반드시 사용자가 단추를 누른 그 자리에서 불러야 한다(브라우저가 스스로 뜨는 창을 막는다).

/** 지금 화면의 스타일(색 토큰, 공용 클래스, Tailwind 클래스)을 새 창에 옮긴다 */
function copyStyles(doc) {
  Array.from(document.styleSheets).forEach((sheet) => {
    try {
      const style = doc.createElement('style')
      style.textContent = [...sheet.cssRules].map((r) => r.cssText).join('\n')
      doc.head.appendChild(style)
    } catch {
      // 다른 출처의 스타일은 규칙을 읽을 수 없다. 링크만 옮긴다
      if (sheet.href) {
        const link = doc.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        doc.head.appendChild(link)
      }
    }
  })
}

/**
 * 창의 가장 큰 세로 길이. 브라우저는 항상 위 창이 화면을 다 가리지 못하게 화면의 80%쯤까지만 늘릴 수 있게 막는다(웹 페이지가 풀 수 없다).
 * 그래서 처음부터 그 높이로 띄운다(2026-11-27 사용자 결정). 더 크게 요청해도 브라우저가 줄인다.
 * 기준은 작업 표시줄을 뺀 높이(availHeight)가 아니라 화면 전체 높이(height)다. 엣지에서 재 보니 상한이 화면 전체 높이의 80%였다
 * (1536 × 864 화면에서 창 바깥 691, 제목 줄을 뺀 안쪽 658). 요청이 상한보다 조금 커도 브라우저가 상한으로 맞춘다.
 */
export const maxFloatHeight = () => {
  const screenHeight = window.screen?.height || window.screen?.availHeight || 900
  return Math.max(480, Math.floor(screenHeight * 0.8))
}

/**
 * 창을 띄운다. 돌려주는 값: { win(창), root(그릴 자리), alwaysOnTop(항상 위 창인가) }. 띄우지 못하면(팝업 차단) null.
 * 창을 닫는 것은 부르는 쪽이 한다(win.close()). 사용자가 창을 직접 닫으면 win 의 pagehide 가 온다.
 * height 를 주지 않으면 띄울 수 있는 가장 큰 세로 길이(maxFloatHeight)로 띄운다.
 * 크롬 · 엣지는 사용자가 창의 크기나 자리를 바꾸면 그것을 기억했다가 다음에 그대로 띄운다. 그때는 여기서 준 크기보다 그 크기가 먼저다.
 */
export async function openFloatWindow({ width = 440, height = maxFloatHeight(), title = '' } = {}) {
  let win = null
  let alwaysOnTop = false
  if ('documentPictureInPicture' in window) {
    try {
      win = await window.documentPictureInPicture.requestWindow({ width, height })
      alwaysOnTop = true
    } catch {
      win = null // 막혔거나 쓸 수 없으면 일반 팝업으로 넘어간다
    }
  }
  if (!win) {
    win = window.open('', 'dsinterview-float', `popup=yes,width=${width},height=${height}`)
    if (!win) return null
    // 같은 이름의 창이 남아 있었으면 그 안을 비우고 다시 쓴다
    win.document.head.innerHTML = ''
    win.document.body.innerHTML = ''
  }
  const doc = win.document
  doc.title = title
  // 어두운 화면 여부 등 맨 위 요소의 표시를 그대로 옮긴다
  doc.documentElement.className = document.documentElement.className
  doc.documentElement.lang = document.documentElement.lang || 'ko'
  doc.body.className = document.body.className
  copyStyles(doc)
  const root = doc.createElement('div')
  root.className = 'space-y-3 p-3'
  doc.body.appendChild(root)
  return { win, root, alwaysOnTop }
}
