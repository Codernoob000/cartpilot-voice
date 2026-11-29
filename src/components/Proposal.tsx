import { useEffect, useMemo, useRef, useState } from 'react'
import { prepareCarts } from '../engine'
import { rupees, speak, type PricedResult } from '../lib/flow'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const joinAnd = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export default function Proposal({ result, onDone, onBack }: { result: PricedResult; onDone: () => void; onBack: () => void }) {
  const { proposal, singleShop } = result
  const cards = proposal.cards.filter((c) => !c.isComparison)
  const isSplit = cards.length > 1
  const savingRupees = Math.round(proposal.savingPaise / 100)
  const carts = useMemo(() => prepareCarts(proposal), [proposal])
  const [ratio, setRatio] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [saved, setSaved] = useState(0)
  const trackRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  useEffect(() => {
    const t = setInterval(() => {
      setSaved((s) => {
        if (s >= savingRupees) { clearInterval(t); return savingRupees }
        return s + 1
      })
    }, Math.max(10, Math.min(50, 900 / Math.max(1, savingRupees))))
    return () => clearInterval(t)
  }, [savingRupees])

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
        {cards.length === 0 ? (
          <div className="border-2 border-ink bg-lemon p-5 text-[15px] font-bold">
            None of these items are sold on our shops right now. Go back and change the list.
          </div>
        ) : (
        <>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="border-2 border-ink bg-ink p-5 text-white" style={{ animation: 'fadeUp 0.5s ease-out both' }}>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
              {isSplit ? `Total — split across ${cards.length} shops` : `Total — all on ${cards[0].shop}`}
            </div>
            <div className="mt-1 font-display text-5xl font-black">{rupees(proposal.totalPaise)}</div>
            <div className="mt-2 text-sm font-bold text-white/70">
              {cards.map((c) => `${c.shop} ${rupees(c.subtotalPaise + c.deliveryFeePaise)}`).join(' + ')}, fees included
            </div>
          </div>
          <div className="border-2 border-ink bg-lemon p-5" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '100ms' }}>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">You save</div>
            <div className="mt-1 font-display text-5xl font-black">₹{saved}</div>
            <div className="mt-2 text-sm font-bold text-ink/70">
              {proposal.savingPaise > 0
                ? `Against ${proposal.cheapestSingleShop} alone at ${rupees(proposal.singleShopTotalPaise)} for the same list`
                : `${cards[0].shop} alone is already the cheapest for this list`}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-start gap-3 border-l-[6px] border-venice pl-4">
          <p className="flex-1 text-[15px] font-bold leading-relaxed">
            {isSplit ? 'Why this split: ' : 'Why this shop: '}{proposal.reason}
          </p>
          <button
            type="button"
            onClick={() => speak(proposal.reason)}
            className="shrink-0 border-[1.5px] border-ink bg-white px-2.5 py-1 font-mono text-[11px] font-semibold uppercase"
          >
            Hear it
          </button>
        </div>

        {proposal.unavailableItems.length > 0 && (
          <p className="mt-3 border-2 border-ink bg-[#fff6e0] p-2.5 text-[13px] font-bold">
            Not available on any shop, left out: {joinAnd(proposal.unavailableItems)}.
          </p>
        )}

        <div className="mt-6 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">
          Proof — card by card (display only, not selectable)
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {cards.map((c, i) => (
            <div key={c.shop} className="border-2 border-ink bg-white p-4" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: `${150 + i * 150}ms` }}>
              <div className="flex items-baseline justify-between gap-2">
                <b className="font-display text-lg">{c.shop}</b>
                <span className="font-display text-2xl font-black">{rupees(c.subtotalPaise + c.deliveryFeePaise)}</span>
              </div>
              <p className="mt-1 text-sm font-semibold text-ink/70">{c.items.map(cap).join(' · ')}</p>
              <p className="mt-2 border-[1.5px] border-ink/20 bg-[#fdfcf6] p-2.5 text-[13px] font-bold leading-relaxed">
                {c.reason} Delivery {rupees(c.deliveryFeePaise)} · arrives in {c.etaMin} min.
              </p>
              <span className="mt-3 inline-block border-[1.5px] border-ink px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide">Display only — proof, not a choice</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" style={{ animation: 'fadeUp 0.5s ease-out both', animationDelay: '450ms' }}>
          {singleShop
            .filter((s) => !(cards.length === 1 && s.shop === cards[0].shop))
            .map((s) => {
              if (!s.complete) {
                return (
                  <span key={s.shop} className="border-[1.5px] border-ink bg-white px-3 py-1.5 text-[13px] font-bold text-ink/60 line-through">
                    {s.shop} alone: missing an item
                  </span>
                )
              }
              const more = s.totalPaise - proposal.totalPaise
              return (
                <span key={s.shop} className="border-[1.5px] border-ink bg-white px-3 py-1.5 text-[13px] font-bold">
                  {s.shop} alone: {rupees(s.totalPaise)}{more > 0 ? ` — ${rupees(more)} more` : ''}
                </span>
              )
            })}
          <span className="border-2 border-ink bg-lemon px-3 py-1.5 text-[13px] font-bold">
            {isSplit ? 'Split (recommended)' : `${cards[0].shop} (recommended)`}: {rupees(proposal.totalPaise)} — lowest total
          </span>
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
            <b className="block font-display text-xl">Carts prepared — now pay in the {joinAnd(Object.keys(carts))} app{Object.keys(carts).length > 1 ? 's' : ''}.</b>
            <ul className="mt-2 text-sm font-bold">
              {Object.entries(carts).map(([shop, cart]) => (
                <li key={shop}>{shop}: {cart.items.map(cap).join(', ')} — {rupees(cart.subtotalPaise + cart.deliveryFeePaise)}</li>
              ))}
            </ul>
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

        </>
        )}

        <button type="button" onClick={onBack} className="mt-8 font-mono text-xs font-semibold text-ink/60 underline">
          Back to my list
        </button>
      </div>
    </div>
  )
}