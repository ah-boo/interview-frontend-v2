// 소리를 16kHz 모노 PCM16으로 바꿔 100ms(1600샘플)씩 내보낸다. API 명세 3.1의 오디오 형식.
// AudioWorklet 안에서 돌기 때문에 import를 쓰지 않는 단독 파일이다.
//
// 입력은 둘이다. 0번은 마이크, 1번은 PC에서 나는 소리(화상 면접의 지원자 목소리. 연결했을 때만 들어온다).
// 내보내는 것은 한 갈래다(API 명세가 모노 한 갈래다). 1번이 있으면 둘을 섞는다.
// PC 소리에 말이 있는 동안에는 마이크를 섞지 않는다: 스피커 · TV로 나온 지원자 목소리가 마이크에 다시 들어와 두 번 겹치는 것을 막는다.
// 그 동안 면접위원이 끼어든 말은 빠진다. 기준값(GATE_LEVEL, GATE_HOLD_S)은 실제 회의 소리로 맞춰 본 값이 아니다.
const TARGET_RATE = 16000
const FRAME = 1600
const GATE_LEVEL = 0.02 // PC 소리의 크기(RMS)가 이보다 크면 말이 있다고 본다
const GATE_HOLD_S = 0.4 // 말이 끊긴 뒤에도 이 시간 동안은 마이크를 섞지 않는다

class Pcm16Processor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / TARGET_RATE // 입력 샘플 몇 개가 출력 한 개인가
    this.pos = 0 // 다음 출력 샘플의 입력 위치(소수)
    this.prev = 0 // 직전 블록의 마지막 샘플(블록 경계 보간용)
    this.out = new Int16Array(FRAME)
    this.filled = 0
    this.mix = new Float32Array(128) // 마이크와 PC 소리를 섞은 블록
    this.hold = 0 // 마이크를 섞지 않을 남은 샘플 수
    // 소리 크기(화면의 막대용). 섞기 전의 두 소리를 따로 잰다
    this.micSq = 0
    this.extraSq = 0
    this.count = 0
  }

  /** PC 소리(1번 입력)와 마이크를 한 블록으로 섞는다 */
  mixBlock(mic, extra, n) {
    if (this.mix.length !== n) this.mix = new Float32Array(n)
    const mix = this.mix
    const left = extra[0]
    const right = extra[1] || left
    let sq = 0
    for (let i = 0; i < n; i++) {
      const p = (left[i] + right[i]) / 2
      mix[i] = p
      sq += p * p
    }
    this.extraSq += sq
    if (Math.sqrt(sq / n) > GATE_LEVEL) this.hold = GATE_HOLD_S * sampleRate
    const micOff = this.hold > 0
    this.hold = Math.max(0, this.hold - n)
    if (mic && !micOff) for (let i = 0; i < n; i++) mix[i] += mic[i]
    return mix
  }

  process(inputs) {
    const mic = inputs[0] && inputs[0][0]
    const extra = inputs[1] && inputs[1].length ? inputs[1] : null
    const n = (mic && mic.length) || (extra && extra[0].length) || 0
    if (!n) return true
    if (mic) for (let i = 0; i < n; i++) this.micSq += mic[i] * mic[i]
    this.count += n
    const input = extra ? this.mixBlock(mic, extra, n) : mic
    while (this.pos < n) {
      const i = Math.floor(this.pos)
      const frac = this.pos - i
      const a = i === 0 ? this.prev : input[i - 1]
      const b = input[i]
      const s = Math.max(-1, Math.min(1, a + (b - a) * frac))
      this.out[this.filled++] = s < 0 ? s * 0x8000 : s * 0x7fff
      if (this.filled === FRAME) {
        const level = Math.sqrt(this.micSq / this.count)
        const extraLevel = Math.sqrt(this.extraSq / this.count)
        const buf = this.out.buffer
        this.port.postMessage({ pcm: buf, level, extraLevel }, [buf])
        this.out = new Int16Array(FRAME)
        this.filled = 0
        this.micSq = this.extraSq = this.count = 0
      }
      this.pos += this.ratio
    }
    this.pos -= n
    this.prev = input[n - 1]
    return true
  }
}

registerProcessor('pcm16-processor', Pcm16Processor)
