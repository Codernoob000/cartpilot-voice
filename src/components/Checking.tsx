import { useEffect, useState } from 'react'

type ShopStatus = 'waiting' | 'checking' | 'done'

const SHOPS = [
  { id: 'blinkit', name: 'Blinkit', chip: 'bg-lemon', eta: '18 min' },
  { id: 'zepto', name: 'Zepto', chip: 'bg-gold', eta: '15 min' },
  { id: 'instamart', name: 'Swiggy Instamart', chip: 'bg-venice', eta: '22 min' },
]

export default function Checking({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [status, setStatus] = useState<Record<string, ShopStatus>>({
    blinkit: 'checking',
    zepto: 'waiting',
    instamart: 'waiting',
  })

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, blinkit: 'done', zepto: 'checking' })), 1400))
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, zepto: 'done', instamart: 'checking' })), 2800))
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, instamart: 'done' })), 4200))
    return () => timers.forEach(clearTimeout)
  }, [])

  const allDone = Object.values(status).every((s) => s === 'done')

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-2xl px-6 py-10">
        <p className="text-[15px] font-bold leading-relaxed">
          Checking the shops.{' '}
          <span className="font-semibold text-ink/60">
            One shop at a time — prices, delivery fee and offers, then a double-check before we propose anything.
          </span>
        </p>

        <ul className="mt-4 border-2 border-ink">
          {SHOPS.map((shop) => {
            const state = status[shop.id]
            return (
              <li
                key={shop.id}
                className="flex items-center gap-3 border-b-[1.5px] border-ink/15 px-4 py-4 last:border-b-0"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center border-2 border-ink font-display text-sm font-black ${shop.chip}`}>
                  {shop.name[0]}
                </span>
                <div className="min-w-0">
                  <b className="block text-[15.5px]">{shop.name}</b>
                  <span className="text-xs font-semibold leading-relaxed text-ink/60">
                    Item prices, delivery fee and offers for all 3 items · {shop.eta}
                  </span>
                </div>
                <span
                  className={`ml-auto shrink-0 border-[1.5px] border-ink px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide ${
                    state === 'checking' ? 'animate-pulse bg-gold' : state === 'done' ? 'bg-venice' : 'bg-white'
                  }`}
                >
                  {state === 'checking' ? 'Checking…' : state === 'done' ? 'Done' : 'Waiting'}
                </span>
              </li>
            )
          })}
        </ul>

        {allDone && (
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onDone}
              className="border-2 border-ink bg-gold px-6 py-3.5 font-display text-base font-extrabold text-ink shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
            >
              See the proposal
            </button>
            <span className="max-w-[30ch] text-[13px] font-bold leading-relaxed text-ink/60">
              All three shops checked. Prices double-checked just now.
            </span>
          </div>
        )}

        <button type="button" onClick={onBack} className="mt-8 font-mono text-xs font-semibold text-ink/60 underline">
          Back to verification
        </button>
      </div>
    </div>
  )
}