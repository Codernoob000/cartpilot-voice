import { useEffect, useRef, useState } from 'react'
import PulseCart from './PulseCart'

const BARS = 36
const BAR_COLORS = ['#f3a257', '#1C1917', '#62c6bf']

type MicState = 'asking' | 'granted' | 'denied' | 'unavailable'

export default function Listening({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [listening, setListening] = useState(true)
  const [stopped, setStopped] = useState(false)
  const [micState, setMicState] = useState<MicState>('asking')
  const [showType, setShowType] = useState(false)
  const [typedList, setTypedList] = useState('')
  const streamRef = useRef<MediaStream | null>(null)

  // --- MIC PERMISSION: asks the browser for the microphone when this screen opens ---
  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicState('unavailable')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        streamRef.current = stream
        setMicState('granted')
      })
      .catch(() => setMicState('denied'))
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const micBlocked = micState === 'denied' || micState === 'unavailable'

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-2xl px-6 py-10 text-center">
        <span className="inline-block bg-ink px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-lemon">
          {micBlocked
            ? 'Mic blocked — type instead'
            : stopped
              ? 'Speaking stopped'
              : listening
                ? 'Listening — speak now'
                : 'Paused'}
        </span>

        <div className="relative mx-auto mt-6 flex h-[230px] w-[230px] items-center justify-center">
          <div
            className="absolute inset-0"
            style={{ animation: 'floaty 3.2s ease-in-out infinite', animationPlayState: listening && !micBlocked ? 'running' : 'paused' }}
            aria-hidden="true"
          >
            {Array.from({ length: BARS }).map((_, i) => {
              const angle = (i / BARS) * 360
              const height = 10 + Math.round(9 * Math.abs(Math.sin(i * 1.7)))
              return (
                <span
                  key={i}
                  className="absolute left-1/2 top-1/2 w-[5px] border border-ink/35"
                  style={{
                    height: `${height}px`,
                    background: BAR_COLORS[i % 3],
                    transform: `translate(-50%,-50%) rotate(${angle}deg) translateY(-104px)`,
                    animation: `barPulse ${0.9 + (i % 5) * 0.22}s ease-in-out ${i * 0.06}s infinite`,
                    animationPlayState: listening && !micBlocked ? 'running' : 'paused',
                  }}
                />
              )
            })}
          </div>
          <button
            type="button"
            aria-label="Pulse Cart — tap to pause or resume listening"
            onClick={() => (listening ? setListening(false) : (setListening(true), setStopped(false)))}
            className="relative z-10 flex h-32 w-32 items-center justify-center rounded-full border-[2.5px] border-ink bg-lemon"
            style={{ opacity: stopped || micBlocked ? 0.35 : 1 }}
          >
            <PulseCart size={72} />
          </button>
        </div>

        <div className="h-11" aria-hidden="true" />

        <div className="mx-auto max-w-[520px] border-2 border-ink bg-[#fdfcf6] p-4 text-left">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/60">What it heard</div>
          <p className="mt-2 text-lg font-bold leading-relaxed">
            “2 kilos atta, <span className="text-venice-dark">1 litre milk</span>, 1 kilo onions…”
          </p>
        </div>

        {micBlocked && (
          <div className="mx-auto mt-4 max-w-[520px] border-2 border-ink bg-lemon p-3 text-left">
            <b className="block text-sm">Microphone is blocked.</b>
            <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink/70">
              The browser did not allow the mic. You can still type your list below and continue.
            </p>
          </div>
        )}

        {micBlocked || showType ? (
          <div className="mx-auto mt-4 flex max-w-[520px] gap-2">
            <input
              value={typedList}
              onChange={(e) => setTypedList(e.target.value)}
              placeholder="Type your list — e.g. 2 kilos atta, 1 litre milk, 1 kilo onions"
              className="min-w-0 flex-1 border-2 border-ink bg-white px-3 py-2.5 text-sm font-semibold"
              aria-label="Type your grocery list"
            />
            <button
              type="button"
              onClick={onDone}
              className="shrink-0 border-2 border-ink bg-gold px-4 py-2.5 font-display text-sm font-extrabold text-ink"
            >
              Use this list
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowType(true)}
            className="mt-4 font-mono text-xs font-semibold text-ink/60 underline"
          >
            Type your list instead
          </button>
        )}

        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          {!stopped ? (
            <button
              type="button"
              onClick={() => { setListening(false); setStopped(true) }}
              className="border-2 border-ink bg-ink px-6 py-3 font-display text-sm font-extrabold text-white"
            >
              Done speaking
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setListening(true); setStopped(false) }}
              className="border-2 border-ink bg-white px-6 py-3 font-display text-sm font-extrabold text-ink"
            >
              Keep listening
            </button>
          )}
          {stopped && (
            <button
              type="button"
              onClick={onDone}
              className="border-2 border-ink bg-gold px-6 py-3 font-display text-sm font-extrabold text-ink shadow-[4px_4px_0_#1C1917]"
            >
              Check my list
            </button>
          )}
        </div>

        {stopped && (
          <p className="mx-auto mt-5 max-w-[520px] border-t-[1.5px] border-dashed border-ink/30 pt-3 text-left text-sm font-bold leading-relaxed text-ink/60">
            <b className="text-ink">Speaking stopped — the Pulse Cart leaves the flow here.</b> It does not appear on Verification, Checking or Proposal. From this point on, only buttons and the slide control move you forward.
          </p>
        )}

        <button type="button" onClick={onBack} className="mt-8 font-mono text-xs font-semibold text-ink/60 underline">
          Back home
        </button>
      </div>
    </div>
  )
}
