import PulseCart from './PulseCart'

export default function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen bg-white font-sans text-ink">
      <div className="mx-auto max-w-6xl px-6 pb-28 pt-8 md:px-10">
        <header className="flex flex-wrap items-baseline gap-x-3">
          <p className="font-display text-2xl font-black tracking-tight">CartPilot</p>
          <p className="text-sm font-semibold text-ink/60">Groceries at the lowest cost, by voice.</p>
        </header>

        <section className="mt-10">
          <h1 className="font-display text-4xl font-black leading-tight md:text-5xl">
            Say your grocery list.{' '}
            <mark className="bg-venice px-2 text-ink">We find the lowest total.</mark>
          </h1>
          <p className="mt-4 max-w-2xl text-base font-semibold leading-relaxed text-ink/70">
            CartPilot is a voice-first grocery agent. Speak your list in your own
            language — it checks Blinkit, Zepto and Swiggy Instamart, works out the
            true landed cost of each basket, and splits the cart across shops when
            that is cheaper.
          </p>
        </section>

        <div className="mt-6 flex flex-wrap items-baseline gap-x-6 gap-y-2 border-2 border-ink bg-lemon px-4 py-3.5">
          <span className="font-display text-2xl font-black">₹412 instead of ₹430</span>
          <span className="text-sm font-bold text-ink/70">
            Worked example: splitting one basket across two shops saves ₹18.
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="border-2 border-ink bg-white p-4">
            <span className="flex h-9 w-9 items-center justify-center bg-gold font-display text-xl font-black">1</span>
            <b className="mt-3 block font-display text-base">Speak the list</b>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
              Tap the Pulse Cart and just talk — English, Hindi, Telugu, your words.
            </p>
          </div>
          <div className="border-2 border-ink bg-white p-4">
            <span className="flex h-9 w-9 items-center justify-center bg-venice font-display text-xl font-black">2</span>
            <b className="mt-3 block font-display text-base">It checks the shops</b>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
              Prices, delivery and fees compared across all three shops, item by item.
            </p>
          </div>
          <div className="border-2 border-ink bg-white p-4">
            <span className="flex h-9 w-9 items-center justify-center border-[1.5px] border-ink bg-lemon font-display text-xl font-black">3</span>
            <b className="mt-3 block font-display text-base">You approve</b>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
              Nothing is prepared until you slide to confirm. Payment always stays in the shop apps.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="flex items-start gap-3 border-[1.5px] border-ink bg-[#fdfcf6] p-3">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1C1917" strokeWidth="2" className="mt-0.5 shrink-0"><rect x="9" y="2" width="6" height="12" /><path d="M5 10a7 7 0 0 0 14 0M12 19v3" /></svg>
            <div>
              <b className="block text-sm">Microphone access</b>
              <span className="text-xs font-semibold leading-relaxed text-ink/60">So you can speak your list instead of typing it.</span>
            </div>
          </div>
          <div className="flex items-start gap-3 border-[1.5px] border-ink bg-[#fdfcf6] p-3">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1C1917" strokeWidth="2" className="mt-0.5 shrink-0"><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></svg>
            <div>
              <b className="block text-sm">Location access</b>
              <span className="text-xs font-semibold leading-relaxed text-ink/60">Shops, delivery and distance feed the price optimiser.</span>
            </div>
          </div>
          <div className="flex items-start gap-3 border-[1.5px] border-ink bg-[#fdfcf6] p-3">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1C1917" strokeWidth="2" className="mt-0.5 shrink-0"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>
            <div>
              <b className="block text-sm">Login</b>
              <span className="text-xs font-semibold leading-relaxed text-ink/60">Only if needed — never a gate before the mic.</span>
              <span className="mt-1 inline-block bg-ink px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">Optional</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            onClick={onStart}
            className="border-2 border-ink bg-venice px-8 py-3.5 font-display text-lg font-extrabold text-ink shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
          >
            Get started
          </button>
          <span className="text-sm font-bold text-ink/60">One tap takes you straight to Listening.</span>
        </div>
      </div>

      <button
        onClick={onStart}
        aria-label="Pulse Cart — tap to start listening"
        className="fixed bottom-5 right-5 z-10 flex h-16 w-16 items-center justify-center rounded-full border-[2.5px] border-ink bg-lemon shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
      >
        <PulseCart size={34} />
      </button>
    </div>
  )
}