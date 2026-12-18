// An original half-time groove. Schedule ahead on the audio clock to keep the beat stable.
export function soundtrack() {
  let audio, mix, noise, echo, timer, next, tick = 0, scene = 0, playing = false
  const step = 60 / 138 / 4
  const roots = [[38,34,36,33],[41,36,38,34],[36,32,39,34]]
  const motifs = [
    [12,19,24,22,19,15,10,12],
    [24,19,14,12,19,26,24,19],
    [24,27,19,22,24,15,19,14]
  ]
  const hz = note => 440 * 2**((note-69)/12)

  function init() {
    audio = new AudioContext()
    mix = audio.createGain()
    mix.gain.value = 0
    mix.connect(audio.destination)
    echo = audio.createDelay()
    echo.delayTime.value = step*3
    const feedback = audio.createGain()
    feedback.gain.value = .32
    echo.connect(feedback)
    feedback.connect(echo)
    feedback.connect(mix)
    noise = audio.createBuffer(1,audio.sampleRate*.25,audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1
  }
  function play(node, at, gain, attack, length, wet = false) {
    const env = audio.createGain()
    env.gain.setValueAtTime(.0001,at)
    env.gain.linearRampToValueAtTime(gain,at+attack)
    env.gain.exponentialRampToValueAtTime(.0001,at+length)
    node.connect(env)
    env.connect(mix)
    if (wet) env.connect(echo)
    node.start(at)
    node.stop(at+length)
  }
  function tone(type, freq, at, gain, attack, length, endFreq, wet) {
    const osc = audio.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq,at)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq,at+.09)
    play(osc,at,gain,attack,length,wet)
  }
  function drum(at, snare) {
    const src = audio.createBufferSource()
    src.buffer = noise
    const filter = audio.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = snare ? 1500 : 7600
    src.connect(filter)
    const env = audio.createGain()
    env.gain.setValueAtTime(snare ? .1 : .063,at)
    env.gain.exponentialRampToValueAtTime(.0001,at+(snare ? .19 : .061))
    filter.connect(env)
    env.connect(mix)
    src.start(at)
  }
  function beat(t, n) {
    const pos = n%16
    const bar = Math.floor(n/16)%4
    const root = roots[scene][bar]
    if (pos === 0) {
      for (const interval of [12,19,27]) tone('sine',hz(root+interval),t,.048,.35,3.1,null,true)
    }
    if ([0,6,11].includes(pos)) {
      tone('sine',143,t,.4,.004,.31,43)
      tone('triangle',hz(root-1),t+.01,.23,.024,.86,hz(root))
    }
    if (pos === 8) {
      drum(t,true)
      tone('sine',210,t,.13,.003,.15,140)
    }
    if (pos%2 === 0 || pos === 13) drum(t+.008,false)
    if ([0,3,7,10,14].includes(pos)) {
      const index = ([0,3,7,10,14].indexOf(pos)+bar*2)%8
      const freq = hz(root+12+motifs[scene][index])
      tone('triangle',freq,t,.086,.008,.68,null,true)
      tone('sine',freq*1.498,t,.033,.004,.31,null,true)
    }
  }
  function schedule() {
    if (next < audio.currentTime) next = audio.currentTime+.035
    while (next < audio.currentTime+.15) {
      beat(next,tick++)
      next += step
    }
  }
  return {
    get playing() {return playing},
    theme(index) {scene=index},
    async toggle() {
      if (!audio) init()
      clearInterval(timer)
      if (playing) {
        playing = false
        mix.gain.setTargetAtTime(0,audio.currentTime,.035)
        timer = setTimeout(() => audio.suspend(),200)
      } else {
        await audio.resume()
        playing = true
        mix.gain.setTargetAtTime(.5,audio.currentTime,.06)
        next = audio.currentTime+.03
        schedule()
        timer = setInterval(schedule,50)
      }
    }
  }
}
