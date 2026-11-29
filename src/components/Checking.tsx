import { useEffect, useState } from 'react'
import type { MatchedItem } from '../engine'
import { price, type PricedResult } from '../lib/flow'

type ShopStatus = 'waiting' | 'checking' | 'done'

// Display order and chip colours; ETAs come from the data (getShops).
const SHOPS = [
  { id: 'blinkit', name: 'Blinkit', chip: 'bg-lemon' },
  { id: 'zepto', name: 'Zepto', chip: 'bg-gold' },
  { id: 'instamart', name: 'Swiggy Instamart', chip: 'bg-venice' },
]

export default function Checking({
  items,
  onDone,
  onBack,
}: {
  items: MatchedItem[]
  onDone: (result: PricedResult) => void
  onBack: () => void
}) {
  const [status, setStatus] = useState<Record<string, ShopStatus>>({
    blinkit: 'checking',
    zepto: 'waiting',
    instamart: 'waiting',
  })
  const [result, setResult] = useState<PricedResult | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    price(items).then(
      (r) => { if (live) setResult(r) },
      (e: Error) => { if (live) setError(e.message) },
    )
    const timers: ReturnType<typeof setTimeout>[] = []
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, blinkit: 'done', zepto: 'checking' })), 900))
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, zepto: 'done', instamart: 'checking' })), 1800))
    timers.push(setTimeout(() => setStatus((s) => ({ ...s, instamart: 'done' })), 2700))
    return () => { live = false; timers.forEach(clearTimeout) }
  }, [items])

  const animDone = Object.values(status).every((s) => s === 'done')
  const allDone = animDone && result !== null
  const eta = (name: string) => result?.shops.find((s) => s.name === name)?.etaMin
  const count = items.filter((i) => i.productId > 0).length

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
            const state = status[shop.id] === 'done' && !result ? 'checking' : status[shop.id]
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
                    Item prices, delivery fee and offers for {count} item{count === 1 ? '' : 's'}{eta(shop.name) ? ` · ${eta(shop.name)} min` : ''}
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

        {error && (
          <div className="mt-5 border-2 border-ink bg-lemon p-3 text-sm font-bold">Could not price the list: {error}</div>
        )}

        {result && result.warnings.length > 0 && (
          <ul className="mt-5 border-2 border-ink bg-lemon p-3 text-sm font-bold">
            {result.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}

        {allDone && (
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => result && onDone(result)}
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