import { useEffect, useRef, useState } from 'react'

export default function Proposal({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [ratio, setRatio] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [saved, setSaved] = useState(0)
  const trackRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  useEffect(() => {
    const t = setInterval(() => {
      setSaved((s) => {
        if (s >= 18) { clearInterval(t); return 18 }
        return s + 1
      })
    }, 50)
    return () => clearInterval(t)
  }, [])

  const updateFromClientX = (clientX: number) => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    setRatio(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)))
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (confirmed) return
    draggingRef.current = true
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    updateFromClientX(e.clientX)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || confirmed) return
    updateFromClientX(e.clientX)
  }

  const onPointerUp = () => {
    if (!draggingRef.current || confirmed) return
    draggingRef.current = false
    if (ratio >= 0.9) { setRatio(1); setConfirmed(true) }
    else setRatio(0)
  }

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-10 md:px-10">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="border-2 border-ink bg-ink p-5 text-white" style={{ animation: 'fadeUp 0.5s ease-out both' }}>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">Total — split across 2 shops</div>
            <div className="mt-1 font-display text-5xl font-black">₹412</div>
            <div className="mt-2 text-sm font-bold text-white/70">Blinkit ₹240 + Instamart ₹172, fees included</div>
          </div>
          <div className="border-2 border-ink bg-lemon p-5" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '100ms' }}>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">You save</div>
            <div className="mt-1 font-display text-5xl font-black">₹{saved}</div>
            <div className="mt-2 text-sm font-bold text-ink/70">Against Zepto alone at ₹430 for the same list</div>
          </div>
        </div>

        <p className="mt-5 border-l-[6px] border-venice pl-4 text-[15px] font-bold leading-relaxed">
          Why this split: You save ₹18 because milk is cheaper on Instamart and atta and onions are cheapest on Blinkit.
        </p>

        <div className="mt-6 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">
          Proof — card by card (display only, not selectable)
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="border-2 border-ink bg-white p-4" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '150ms' }}>
            <div className="flex items-baseline justify-between gap-2">
              <b className="font-display text-lg">Blinkit</b>
              <span className="font-display text-2xl font-black">₹240</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink/70">Atta 2 kg · Onions 1 kg</p>
            <p className="mt-2 border-[1.5px] border-ink/20 bg-[#fdfcf6] p-2.5 text-[13px] font-bold leading-relaxed">
              Atta and onions are cheapest on Blinkit. Delivery ₹0 · arrives in 18 min.
            </p>
            <span className="mt-3 inline-block border-[1.5px] border-ink px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide">Display only — proof, not a choice</span>
          </div>
          <div className="border-2 border-ink bg-white p-4" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '300ms' }}>
            <div className="flex items-baseline justify-between gap-2">
              <b className="font-display text-lg">Swiggy Instamart</b>
              <span className="font-display text-2xl font-black">₹172</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink/70">Milk 1 litre</p>
            <p className="mt-2 border-[1.5px] border-ink/20 bg-[#fdfcf6] p-2.5 text-[13px] font-bold leading-relaxed">
              Milk is cheapest on Instamart. Delivery ₹0 · arrives in 22 min.
            </p>
            <span className="mt-3 inline-block border-[1.5px] border-ink px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide">Display only — proof, not a choice</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '450ms' }}>
          <span className="border-[1.5px] border-ink bg-white px-3 py-1.5 text-[13px] font-bold text-ink/60 line-through">Blinkit alone: ₹447 — the priciest option</span>
          <span className="border-[1.5px] border-ink bg-white px-3 py-1.5 text-[13px] font-bold">Zepto alone: ₹430 — ₹18 more</span>
          <span className="border-2 border-ink bg-lemon px-3 py-1.5 text-[13px] font-bold">Split (recommended): ₹412 — lowest total</span>
        </div>

        {!confirmed ? (
          <div className="mt-8" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '600ms' }}>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">
              The only approval in the whole flow — try it
            </div>
            <div
              ref={trackRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              className="relative mt-2 h-14 w-[300px] max-w-full touch-none select-none overflow-hidden border-2 border-ink bg-white"
              role="slider"
              aria-label="Slide to confirm"
              aria-valuenow={Math.round(ratio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="absolute inset-y-0 left-0 bg-venice" style={{ width: `${ratio * 100}%` }} />
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center font-mono text-xs font-semibold uppercase tracking-wide">
                Slide to confirm
              </div>
              <div
                className="absolute top-0 z-30 flex h-14 w-14 cursor-grab items-center justify-center border-2 border-ink bg-ink font-display text-lg font-black text-white active:cursor-grabbing"
                style={{ left: `calc(${ratio * 100}% - ${ratio * 56}px)` }}
              >
                &gt;&gt;
              </div>
            </div>
            <p className="mt-2 text-[13px] font-bold text-ink/60">Nothing is ordered or paid yet. Sliding only prepares the carts.</p>
          </div>
        ) : (
          <div className="mt-8 border-2 border-ink bg-venice p-5" style={{ animation: 'fadeUp 0.5s ease-out both' }}>
            <b className="block font-display text-xl">Carts prepared — now pay in the Blinkit and Instamart apps.</b>
            <p className="mt-1 text-sm font-bold text-ink/70">Nothing was ordered or paid by CartPilot. Your list is saved for next week.</p>
            <button
              type="button"
              onClick={onDone}
              className="mt-4 border-2 border-ink bg-ink px-6 py-3 font-display text-sm font-extrabold text-white"
            >
              Speak a new list
            </button>
          </div>
        )}

        <button type="button" onClick={onBack} className="mt-8 font-mono text-xs font-semibold text-ink/60 underline">
          Back to checking
        </button>
      </div>
    </div>
  )
}