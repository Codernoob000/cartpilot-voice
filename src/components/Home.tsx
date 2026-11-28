import PulseCart from './PulseCart'

export default function Home({ onStart }: { onStart: () => void }) {
  return (
    <div className="relative mx-auto min-h-screen max-w-md bg-paper px-5 pb-32 pt-8 text-ink">
      <header>
        <p className="text-2xl font-bold tracking-tight">CartPilot</p>
        <p className="mt-1 text-sm text-ink/70">Groceries at the lowest cost, by voice.</p>
      </header>

      <section className="mt-8">
        <h1 className="text-4xl font-bold leading-tight">
          Speak your list.<br />Pay the lowest price.
        </h1>
        <p className="mt-3 text-base leading-relaxed">
          Speak your grocery list in your own language. CartPilot checks
          Blinkit, Zepto and Swiggy Instamart and finds the cheapest way to buy it.
        </p>
      </section>

      <section className="mt-6 bg-lemon px-4 py-4">
        <p className="text-sm font-semibold">Example: atta, milk, onions</p>
        <p className="mt-1 text-2xl font-bold">₹412 instead of ₹430</p>
        <p className="text-base font-semibold">You save ₹18</p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">How it works</h2>
        <ol className="mt-3 space-y-3">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-gold font-bold">1</span>
            <p className="pt-1"><strong>Speak the list.</strong> Say what you need, in any language.</p>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-gold font-bold">2</span>
            <p className="pt-1"><strong>It checks the shops.</strong> Prices, delivery and distance, compared.</p>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-gold font-bold">3</span>
            <p className="pt-1"><strong>You approve.</strong> Nothing is ordered without your yes.</p>
          </li>
        </ol>
      </section>

      <button onClick={onStart} className="mt-8 w-full bg-venice py-4 text-lg font-bold text-white">
        Get started
      </button>

      <p className="mt-4 text-center text-sm text-ink/70">
        Microphone access · Location access · Login optional
      </p>

      <button
        onClick={onStart}
        aria-label="Tap to speak"
        className="fixed bottom-6 left-1/2 flex h-20 w-20 -translate-x-1/2 items-center justify-center rounded-full bg-gold shadow-lg"
      >
        <PulseCart size={44} />
      </button>
    </div>
  )
}