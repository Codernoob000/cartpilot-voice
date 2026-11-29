import { useEffect, useState } from 'react'
import type { MatchedItem } from '../engine'
import { analyse } from '../lib/flow'

const UNIT_LABEL: Record<string, string> = { kg: 'kg', litre: 'litre', pack: 'pack', piece: 'piece', dozen: 'dozen' }
const qtyLabel = (it: MatchedItem) => `${it.quantity} ${UNIT_LABEL[it.unit] ?? it.unit}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export default function Verification({
  transcript,
  onConfirm,
  onBack,
}: {
  transcript: string
  onConfirm: (items: MatchedItem[]) => void
  onBack: () => void
}) {
  const [items, setItems] = useState<MatchedItem[] | null>(null)
  const [editing, setEditing] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    analyse(transcript).then((m) => { if (live) setItems(m) })
    return () => { live = false }
  }, [transcript])

  const update = (idx: number, patch: Partial<MatchedItem>) =>
    setItems((cur) => cur && cur.map((it, i) => (i === idx ? { ...it, ...patch } : it)))

  const pickCandidate = (idx: number, productId: number) => {
    const it = items![idx]
    if (productId === 0) { update(idx, { productId: 0, productCode: '', needsVerification: true }); return }
    const c = it.candidates.find((x) => x.productId === productId)
    if (c) update(idx, { productId: c.productId, productCode: c.productCode, name: c.name, unit: c.unit, confidence: c.confidence, needsVerification: false })
  }

  const remove = (idx: number) => { setItems((cur) => cur && cur.filter((_, i) => i !== idx)); setEditing(null) }

  const usable = (items ?? []).filter((it) => it.productId > 0 && it.quantity > 0)

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-2xl px-6 py-10">
        <p className="text-[15px] font-bold leading-relaxed">
          Here is what we heard.{' '}
          <span className="font-semibold text-ink/60">
            Check each line — tap any item to fix it before we price anything.
          </span>
        </p>
        {transcript && (
          <p className="mt-2 font-mono text-[12px] font-semibold text-ink/50">“{transcript}”</p>
        )}

        {items === null ? (
          <p className="mt-4 border-2 border-ink p-4 text-sm font-bold text-ink/60">Matching your list…</p>
        ) : items.length === 0 ? (
          <div className="mt-4 border-2 border-ink bg-lemon p-4 text-sm font-bold">
            We could not find any items in that. Go back and try again — for example “2 kilos atta, 1 litre milk”.
          </div>
        ) : (
          <ul className="mt-4 border-2 border-ink">
            {items.map((item, idx) => {
              const open = editing === idx
              const missing = item.productId === 0
              const flag = missing || item.needsVerification
              return (
                <li
                  key={idx}
                  className={`border-b-[1.5px] border-ink/15 px-4 py-3.5 last:border-b-0 ${open ? 'bg-lemon' : flag ? 'bg-[#fff6e0]' : 'bg-white'}`}
                >
                  <div
                    tabIndex={0}
                    role="button"
                    onClick={() => setEditing(open ? null : idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditing(open ? null : idx) }
                    }}
                    className="flex cursor-pointer items-center gap-3"
                    aria-label={`${item.name}, ${qtyLabel(item)}. Tap to fix.`}
                  >
                    <span className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center border-2 border-ink ${flag ? 'bg-gold' : 'bg-venice'}`}>
                      {flag ? (
                        <b className="font-display text-sm">?</b>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#1C1917" strokeWidth="2.6">
                          <polyline points="2,7.5 5.5,11 12,3" />
                        </svg>
                      )}
                    </span>
                    <span className="text-[15.5px] font-extrabold">
                      {cap(item.name)}
                      {missing && <span className="ml-2 text-xs font-bold text-ink/60">— not in our shops, will be skipped</span>}
                      {!missing && item.needsVerification && <span className="ml-2 text-xs font-bold text-ink/60">— please check</span>}
                    </span>
                    <span className="ml-auto font-mono text-[13px] font-semibold text-ink/60">{qtyLabel(item)}</span>
                    <span className={`shrink-0 border-[1.5px] border-ink px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide ${open ? 'bg-ink text-white' : 'bg-white'}`}>
                      {open ? 'Tap to save' : 'Tap to fix'}
                    </span>
                  </div>

                  {open && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 pl-[38px]">
                      <label className="font-mono text-[11px] font-semibold uppercase text-ink/60">
                        Qty
                        <input
                          type="number"
                          min={0.25}
                          step={0.25}
                          value={item.quantity}
                          onChange={(e) => update(idx, { quantity: Math.max(0, Number(e.target.value) || 0) })}
                          className="ml-2 w-20 border-2 border-ink bg-white px-2 py-1 font-mono text-[13px] font-semibold"
                          aria-label={`Quantity for ${item.name}`}
                        />
                        <span className="ml-1">{UNIT_LABEL[item.unit] ?? item.unit}</span>
                      </label>
                      {(item.candidates.length > 1 || missing) && item.candidates.length > 0 && (
                        <select
                          value={item.productId}
                          onChange={(e) => pickCandidate(idx, Number(e.target.value))}
                          className="border-2 border-ink bg-white px-2 py-1 text-[13px] font-semibold"
                          aria-label={`Which product for ${item.name}`}
                        >
                          {missing && <option value={0}>Skip — not sold here</option>}
                          {item.candidates.map((c) => (
                            <option key={c.productId} value={c.productId}>{cap(c.name)} ({c.unit})</option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(idx)}
                        className="border-[1.5px] border-ink bg-white px-2 py-1 font-mono text-[11px] font-semibold uppercase"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            disabled={usable.length === 0}
            onClick={() => onConfirm((items ?? []).map((it) => ({ ...it, needsVerification: false })).filter((it) => it.quantity > 0))}
            className="border-2 border-ink bg-gold px-6 py-3.5 font-display text-base font-extrabold text-ink shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917] disabled:opacity-40"
          >
            This is my list — Confirm
          </button>
          <span className="max-w-[30ch] text-[13px] font-bold leading-relaxed text-ink/60">
            Nothing is priced or checked until this is pressed.
          </span>
        </div>

        <button type="button" onClick={onBack} className="mt-8 font-mono text-xs font-semibold text-ink/60 underline">
          Back to listening
        </button>
      </div>
    </div>
  )
}
