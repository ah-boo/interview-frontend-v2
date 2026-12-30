// 가져온 곳: 개발팀 interview-frontend 의 features/room/room-socket.js. 바꾼 것: 모의 소켓에 주소를 넘긴다(이 단말이 마이크를 보내는지 알린다. 2026-11-27).
// Agent WebSocket(API 명세 18.6)을 감싼다. mock 주소(mock://)면 모의 소켓을 쓴다.
// 돌려주는 객체: { send(json), sendAudio(arrayBuffer), close() }

export async function openRoomSocket({ url, ticket, roomId, onEvent, onOpen, onClose }) {
  if (url.startsWith('mock://')) {
    const { MockRoomSocket } = await import('@/mocks/socket.js')
    const mock = new MockRoomSocket(roomId, url)
    mock.onmessage = onEvent
    mock.onclose = (e) => onClose?.(e.code)
    onOpen?.()
    return { send: (m) => mock.send(m), sendAudio: (b) => mock.sendAudio(b), close: () => mock.close() }
  }

  const ws = new WebSocket(url)
  ws.binaryType = 'arraybuffer'
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'auth', ticket }))
    onOpen?.()
  }
  ws.onmessage = (e) => {
    if (typeof e.data !== 'string') return
    try {
      onEvent(JSON.parse(e.data))
    } catch {
      /* 모양이 틀린 메시지는 버린다 */
    }
  }
  ws.onclose = (e) => onClose?.(e.code)

  const open = () => ws.readyState === WebSocket.OPEN
  return {
    send: (m) => open() && ws.send(JSON.stringify(m)),
    // 네트워크가 밀리면(2초 분량 = 64,000바이트 이상) 오디오를 버려 지연이 쌓이지 않게 한다
    sendAudio: (buf) => open() && ws.bufferedAmount < 64000 && ws.send(buf),
    close: () => ws.close(1000),
  }
}

/**
 * 같은 방식으로는 다시 붙지 않는 닫힘 코드: 정상 종료, 면접 종류가 맞지 않음, 마이크 단말 중복(4409는 use-room.js가 듣기 전용으로 바꿔 다시 붙는다).
 * 4401 은 넣지 않는다(2026-12-30): Agent 는 백엔드가 잠깐 답하지 못해 방을 열지 못한 때도 4401 로 닫는다. 입장권은 붙을 때마다 새로 받고, 끝난 방은 입장권에서 409 로 멈춘다.
 */
export const FINAL_CLOSE_CODES = [1000, 4403, 4409]
