import { useState } from 'react'

export type ListItem = { id: number; name: string; qty: string }

const INITIAL_ITEMS: ListItem[] = [
  { id: 1, name: 'Atta', qty: '2 kg' },
  { id: 2, name: 'Milk', qty: '1 litre' },
  { id: 3, name: 'Onions', qty: '1 kg' },
]

export default function Verification({ onConfirm, onBack }: { onConfirm: (items: ListItem[]) => void; onBack: () => void }) {
  const [items, setItems] = useState<ListItem[]>(INITIAL_ITEMS)
  const [editingId, setEditingId] = useState<number | null>(null)

  const toggleEdit = (id: number) => setEditingId(editingId === id ? null : id)
  const setQty = (id: number, qty: string) =>
    setItems(items.map((it) => (it.id === id ? { ...it, qty } : it)))

  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-2xl px-6 py-10">
        <p className="text-[15px] font-bold leading-relaxed">
          Here is what we heard.{' '}
          <span className="font-semibold text-ink/60">
            Check each line — tap any item to fix it before we price anything.
          </span>
        </p>

        <ul className="mt-4 border-2 border-ink">
          {items.map((item) => {
            const editing = editingId === item.id
            return (
              <li
                key={item.id}
                tabIndex={0}
                role="button"
                onClick={() => toggleEdit(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEdit(item.id) }
                }}
                className={`flex cursor-pointer items-center gap-3 border-b-[1.5px] border-ink/15 px-4 py-3.5 last:border-b-0 ${editing ? 'bg-lemon' : 'bg-white hover:bg-[#fdfcf6]'}`}
                aria-label={`${item.name}, ${item.qty}. Tap to fix.`}
              >
                <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center border-2 border-ink bg-venice">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#1C1917" strokeWidth="2.6">
                    <polyline points="2,7.5 5.5,11 12,3" />
                  </svg>
                </span>
                <span className="text-[15.5px] font-extrabold">{item.name}</span>
                {editing ? (
                  <input
                    value={item.qty}
                    onChange={(e) => setQty(item.id, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    className="ml-auto w-24 border-2 border-ink bg-white px-2 py-1 font-mono text-[13px] font-semibold"
                    aria-label={`Quantity for ${item.name}`}
                  />
                ) : (
                  <span className="ml-auto font-mono text-[13px] font-semibold text-ink/60">{item.qty}</span>
                )}
                <span className={`shrink-0 border-[1.5px] border-ink px-2 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-wide ${editing ? 'bg-ink text-white' : 'bg-white'}`}>
                  {editing ? 'Tap to save' : 'Tap to fix'}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onConfirm(items)}
            className="border-2 border-ink bg-gold px-6 py-3.5 font-display text-base font-extrabold text-ink shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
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
