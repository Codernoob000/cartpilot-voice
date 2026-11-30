import { useEffect, useRef, useState } from 'react'
import PulseCart from './PulseCart'
import { transcribe, voiceStatus } from '../lib/flow'

const BARS = 36
const BAR_COLORS = ['#f3a257', '#1C1917', '#62c6bf']
const MAX_CLIP_MS = 28000 // Gnani REST takes up to 30 s per clip

type MicState = 'asking' | 'granted' | 'denied' | 'unavailable'
// gnani: record -> voice server (Prisma STT). browser: Web Speech API. type: keyboard only.
type Mode = 'starting' | 'gnani' | 'browser' | 'type'

// Minimal shape of the browser speech API (not in every TS DOM lib).
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start: () => void
  stop: () => void
}
function makeRecognition(): Recognition | null {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

export default function Listening({ onDone, onBack }: { onDone: (transcript: string) => void; onBack: () => void }) {
  const [listening, setListening] = useState(true)
  const [stopped, setStopped] = useState(false)
  const [micState, setMicState] = useState<MicState>(() => ('mediaDevices' in navigator ? 'asking' : 'unavailable'))
  const [recordingOver, setRecordingOver] = useState(false)
  const [mode, setMode] = useState<Mode>('starting')
  const [heard, setHeard] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showType, setShowType] = useState(false)
  const [typedList, setTypedList] = useState('')
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recognitionRef = useRef<Recognition | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Browser speech: Chrome ends a session after a few silent seconds, so keep restarting
  // while the user still wants to talk, and keep the words from earlier sessions.
  const wantRef = useRef(false)
  const finalRef = useRef('')

  // --- MIC PERMISSION + pick the speech engine when this screen opens ---
  useEffect(() => {
    let cancelled = false
    const micReady: Promise<MediaStream | null> = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ audio: true }).then(
          (stream) => { streamRef.current = stream; setMicState('granted'); return stream },
          () => { setMicState('denied'); return null },
        )
      : Promise.resolve(null)

    Promise.all([micReady, voiceStatus()]).then(([stream, status]) => {
      if (cancelled) return
      if (!stream) { setMode('type'); return }
      if (status.gnani && typeof MediaRecorder !== 'undefined') {
        const chunks: Blob[] = []
        const rec = new MediaRecorder(stream)
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
        rec.onstop = async () => {
          setRecordingOver(true)
          setBusy(true)
          try {
            const text = await transcribe(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }))
            setHeard(text)
            if (!text) setError('We did not catch any words. Try again or type your list.')
          } catch (e) {
            setError(`Speech service failed (${(e as Error).message}). Type your list instead.`)
            setShowType(true)
          } finally {
            setBusy(false)
          }
        }
        rec.start()
        recorderRef.current = rec
        timerRef.current = setTimeout(() => { if (rec.state !== 'inactive') { rec.stop(); setListening(false); setStopped(true) } }, MAX_CLIP_MS)
        setMode('gnani')
        return
      }
      const recog = makeRecognition()
      if (recog) {
        // Release our permission stream so the speech engine gets the mic to itself.
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        recog.lang = 'en-IN'
        recog.continuous = true
        recog.interimResults = true
        recog.onresult = (e) => {
          let interim = ''
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i]
            if (r.isFinal) finalRef.current += ` ${r[0]?.transcript ?? ''}`
            else interim += ` ${r[0]?.transcript ?? ''}`
          }
          setHeard(`${finalRef.current} ${interim}`.replace(/\s+/g, ' ').trim())
        }
        recog.onerror = (e) => {
          if (e.error === 'no-speech' || e.error === 'aborted') return // onend restarts it
          wantRef.current = false
          setShowType(true)
          setError(
            e.error === 'not-allowed' || e.error === 'service-not-allowed'
              ? 'The browser blocked speech recognition for this site. Allow the microphone (lock icon in the address bar) and reload, or type your list.'
              : e.error === 'network'
                ? 'The browser could not reach its speech service (it needs internet; some networks, VPNs and Brave block it). Type your list instead.'
                : `Browser speech failed (${e.error}). Type your list instead.`,
          )
        }
        recog.onend = () => {
          if (wantRef.current) { try { recog.start() } catch { /* already restarting */ } }
        }
        wantRef.current = true
        recog.start()
        recognitionRef.current = recog
        setMode('browser')
        return
      }
      setMode('type')
    })

    return () => {
      cancelled = true
      wantRef.current = false
      if (timerRef.current) clearTimeout(timerRef.current)
      const rec = recorderRef.current
      if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop() }
      if (recognitionRef.current) { recognitionRef.current.onend = null; recognitionRef.current.stop() }
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const pause = () => {
    wantRef.current = false
    setListening(false)
    if (recorderRef.current?.state === 'recording') recorderRef.current.pause()
    recognitionRef.current?.stop()
  }
  const resume = () => {
    setError('')
    setListening(true)
    setStopped(false)
    if (recorderRef.current?.state === 'paused') recorderRef.current.resume()
    if (mode === 'browser') { wantRef.current = true; try { recognitionRef.current?.start() } catch { /* already running */ } }
  }
  const finish = () => {
    wantRef.current = false
    setListening(false)
    setStopped(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
    recognitionRef.current?.stop()
    if (mode === 'browser') {
      // Last words arrive just after stop(); if still nothing, offer typing.
      setTimeout(() => {
        if (!finalRef.current.trim()) {
          setError('We did not catch any words. Tap "Keep listening" and speak again, or type your list.')
          setShowType(true)
        }
      }, 1200)
    }
  }

  const micBlocked = micState === 'denied' || micState === 'unavailable'
  const noSpeech = micBlocked || mode === 'type'
  const canResume = mode === 'browser' || (mode === 'gnani' && !recordingOver)

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-2xl px-6 py-10 text-center">
        <span className="inline-block bg-ink px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-lemon">
          {micBlocked
            ? 'Mic blocked — type instead'
            : mode === 'type'
              ? 'No speech service — type your list'
              : busy
                ? 'Understanding your list…'
                : stopped
              ? 'Speaking stopped'
              : listening
                ? 'Listening — speak now'
                : 'Paused'}
        </span>

        <div className="relative mx-auto mt-6 flex h-[230px] w-[230px] items-center justify-center">
          <div
            className="absolute inset-0"
            style={{ animation: 'floaty 3.2s ease-in-out infinite', animationPlayState: listening && !noSpeech && !stopped ? 'running' : 'paused' }}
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
                    animationPlayState: listening && !noSpeech && !stopped ? 'running' : 'paused',
                  }}
                />
              )
            })}
          </div>
          <button
            type="button"
            aria-label="Pulse Cart — tap to pause or resume listening"
            onClick={() => (listening ? pause() : canResume && resume())}
            className="relative z-10 flex h-32 w-32 items-center justify-center rounded-full border-[2.5px] border-ink bg-lemon"
            style={{ opacity: stopped || noSpeech ? 0.35 : 1 }}
          >
            <PulseCart size={72} />
          </button>
        </div>

        <div className="h-11" aria-hidden="true" />

        <div className="mx-auto max-w-[520px] border-2 border-ink bg-[#fdfcf6] p-4 text-left">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/60">What it heard</div>
          <p className="mt-2 min-h-[1.75rem] text-lg font-bold leading-relaxed">
            {heard
              ? `“${heard}”`
              : <span className="text-ink/40">{busy ? 'Listening back…' : mode === 'gnani' ? 'Speak your list, then press Done speaking.' : 'Say something like “2 kilos atta, 1 litre milk, 1 kilo onions”'}</span>}
          </p>
          <p className="mt-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide text-ink/40">
            {mode === 'gnani' ? 'Gnani Prisma speech' : mode === 'browser' ? 'Browser speech' : mode === 'type' ? 'Typing' : 'Starting…'}
          </p>
        </div>

        {error && (
          <div className="mx-auto mt-4 max-w-[520px] border-2 border-ink bg-lemon p-3 text-left text-[13px] font-bold leading-relaxed">
            {error}
          </div>
        )}

        {micBlocked && (
          <div className="mx-auto mt-4 max-w-[520px] border-2 border-ink bg-lemon p-3 text-left">
            <b className="block text-sm">Microphone is blocked.</b>
            <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink/70">
              The browser did not allow the mic. You can still type your list below and continue.
            </p>
          </div>
        )}

        {noSpeech || showType ? (
          <div className="mx-auto mt-4 flex max-w-[520px] gap-2">
            <input
              value={typedList}
              onChange={(e) => setTypedList(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && typedList.trim()) onDone(typedList.trim()) }}
              placeholder="Type your list — e.g. 2 kilos atta, 1 litre milk, 1 kilo onions"
              className="min-w-0 flex-1 border-2 border-ink bg-white px-3 py-2.5 text-sm font-semibold"
              aria-label="Type your grocery list"
            />
            <button
              type="button"
              onClick={() => typedList.trim() && onDone(typedList.trim())}
              disabled={!typedList.trim()}
              className="shrink-0 border-2 border-ink bg-gold px-4 disabled:opacity-40 py-2.5 font-display text-sm font-extrabold text-ink"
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
          {noSpeech ? null : !stopped ? (
            <button
              type="button"
              onClick={finish}
              className="border-2 border-ink bg-ink px-6 py-3 font-display text-sm font-extrabold text-white"
            >
              Done speaking
            </button>
          ) : canResume && (
            <button
              type="button"
              onClick={resume}
              className="border-2 border-ink bg-white px-6 py-3 font-display text-sm font-extrabold text-ink"
            >
              Keep listening
            </button>
          )}
          {stopped && !noSpeech && (
            <button
              type="button"
              onClick={() => onDone(heard)}
              disabled={busy || !heard}
              className="border-2 border-ink bg-gold px-6 py-3 font-display text-sm font-extrabold text-ink shadow-[4px_4px_0_#1C1917] disabled:opacity-40"
            >
              {busy ? 'Understanding…' : 'Check my list'}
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
