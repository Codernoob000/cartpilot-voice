import { useEffect } from 'react'
import PulseCart from './PulseCart'

export default function Home({ onStart }: { onStart: () => void }) {
  // --- LOCATION PERMISSION: asks the browser for location ---
  // Called when the home screen appears, so the pop-up shows here on Home,
  // not stacked behind the mic pop-up on the Listening screen. Chrome shows
  // only one permission pop-up at a time.
  const requestLocation = () => {
    if (!('geolocation' in navigator)) return
    navigator.geolocation.getCurrentPosition(
      () => { /* allowed — the engine will use it for delivery and distance later */ },
      () => { /* denied — the flow continues, the user can type a location later */ },
      { timeout: 8000 }
    )
  }

  useEffect(() => {
    requestLocation()
  }, [])

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const navBtn =
    'border-2 border-ink bg-white px-3 py-1.5 font-display text-sm font-extrabold text-ink hover:bg-venice'

  return (
    <div id="top" className="min-h-screen bg-white font-sans text-ink">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b-2 border-ink bg-white px-6 py-3 md:px-10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border-[2.5px] border-ink bg-lemon">
            <PulseCart size={22} />
          </span>
          <p className="font-display text-2xl font-black tracking-tight">CartPilot</p>
        </div>
        <nav className="flex gap-2" aria-label="Page sections">
          <button type="button" onClick={() => scrollTo('top')} className={navBtn}>
            Home
          </button>
          <button type="button" onClick={() => scrollTo('about')} className={navBtn}>
            About
          </button>
          <button type="button" onClick={() => scrollTo('team')} className={navBtn}>
            Team
          </button>
        </nav>
      </header>

      <div className="mx-auto max-w-6xl px-6 pb-28 pt-8 md:px-10">
        <section>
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
            onClick={() => { requestLocation(); onStart() }}
            className="border-2 border-ink bg-venice px-8 py-3.5 font-display text-lg font-extrabold text-ink shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
          >
            Get started
          </button>
          <span className="text-sm font-bold text-ink/60">One tap takes you straight to Listening.</span>
        </div>

        <section id="about" className="mt-16 scroll-mt-20 border-2 border-ink bg-white p-6 shadow-[6px_6px_0_#1C1917] md:p-8">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">About</p>
          <h2 className="mt-1 font-display text-3xl font-black">Why CartPilot exists</h2>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="border-2 border-ink bg-white p-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-venice-dark">The problem</p>
              <b className="mt-2 block font-display text-lg font-black">Same list, three different totals</b>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-ink/60">
                The same grocery list costs a different amount on Blinkit, Zepto and
                Instamart. Checking three apps by hand takes time, so most people just
                pay whatever one app shows.
              </p>
            </div>
            <div className="border-2 border-ink bg-lemon p-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-venice-dark">The idea</p>
              <b className="mt-2 block font-display text-lg font-black">Speak once, check everywhere</b>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-ink/60">
                Speak your list once, in your own language. The agent checks all three
                shops, works out the true landed cost, and only prepares the carts after
                you say yes.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="border-2 border-ink bg-[#fdfcf6] p-4">
              <span className="inline-block border-[1.5px] border-ink bg-white px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">The old way</span>
              <ol className="mt-3">
                {['Open Blinkit, check prices', 'Open Zepto, check again', 'Open Instamart, check again', 'Pay the first price you saw'].map((step, i, arr) => (
                  <li key={step} className={`flex items-center gap-3 py-2.5 ${i < arr.length - 1 ? 'border-b border-dashed border-ink/20' : ''}`}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center border-[1.5px] border-ink bg-white font-display text-sm font-black">{i + 1}</span>
                    <b className="text-sm">{step}</b>
                  </li>
                ))}
              </ol>
            </div>
            <div className="border-2 border-ink bg-venice/20 p-4">
              <span className="inline-block border-[1.5px] border-ink bg-venice px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">The new way</span>
              <ol className="mt-3">
                {['Speak once', 'The agent checks all three', 'You approve', 'You pay in the shop apps'].map((step, i, arr) => (
                  <li key={step} className={`flex items-center gap-3 py-2.5 ${i < arr.length - 1 ? 'border-b border-dashed border-ink/20' : ''}`}>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center border-[1.5px] border-ink bg-venice font-display text-sm font-black">{i + 1}</span>
                    <b className="text-sm">{step}</b>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="border-2 border-ink bg-gold p-4 shadow-[4px_4px_0_#1C1917]">
              <p className="font-display text-3xl font-black">33M</p>
              <p className="mt-1 text-sm font-bold">monthly quick-commerce users in India</p>
            </div>
            <div className="border-2 border-ink bg-venice p-4 shadow-[4px_4px_0_#1C1917]">
              <p className="font-display text-3xl font-black">150+</p>
              <p className="mt-1 text-sm font-bold">cities with quick commerce</p>
            </div>
          </div>

          <p className="mt-6 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">Who it is for</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="flex items-center gap-2 border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-bold"><span className="h-3 w-3 bg-gold" />Elderly people</span>
            <span className="flex items-center gap-2 border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-bold"><span className="h-3 w-3 bg-venice" />People who can&apos;t read comfortably</span>
            <span className="flex items-center gap-2 border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-bold"><span className="h-3 w-3 bg-lemon" />Busy homemakers</span>
            <span className="flex items-center gap-2 border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-bold"><span className="h-3 w-3 bg-venice-dark" />Anyone who wants the lowest cost</span>
          </div>

          <div className="mt-4 border-[1.5px] border-ink border-l-4 border-l-venice bg-[#fdfcf6] p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-venice-dark">Prototype note</p>
            <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink/60">
              This build runs on a mock dataset. No live shop data, and no partnership
              with Blinkit, Zepto or Instamart yet.
            </p>
          </div>
        </section>

        <section id="team" className="mt-10 scroll-mt-20 border-2 border-ink bg-white p-6 shadow-[6px_6px_0_#1C1917] md:p-8">
          <div className="flex items-center gap-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-venice-dark">The team</p>
            <span className="h-px flex-1 bg-ink/25" />
          </div>
          <h2 className="mt-1 font-display text-3xl font-black">Strawhats</h2>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="border-2 border-ink bg-white p-4 shadow-[4px_4px_0_#1C1917]">
              <span className="flex h-9 w-9 items-center justify-center border-2 border-ink bg-gold font-display text-lg font-black">R</span>
              <b className="mt-3 block font-display text-base">Rithvik Gattu</b>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-venice-dark">Frontend</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
                Screens, flow and design — the whole experience you just walked through.
              </p>
            </div>
            <div className="border-2 border-ink bg-white p-4 shadow-[4px_4px_0_#1C1917]">
              <span className="flex h-9 w-9 items-center justify-center border-2 border-ink bg-venice font-display text-lg font-black">C</span>
              <b className="mt-3 block font-display text-base">Cherish Yepuru</b>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-venice-dark">Engine</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
                Understands the spoken list, finds the cheapest split, and explains why.
              </p>
            </div>
            <div className="border-2 border-ink bg-white p-4 shadow-[4px_4px_0_#1C1917]">
              <span className="flex h-9 w-9 items-center justify-center border-2 border-ink bg-lemon font-display text-lg font-black">P</span>
              <b className="mt-3 block font-display text-base">Pole Raviteja</b>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-venice-dark">Backend</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-ink/60">
                Server, Supabase data and the voice proxy that talks to Gnani.
              </p>
            </div>
          </div>

          <p className="mt-4 border-2 border-ink bg-[#fdfcf6] px-3 py-2 font-mono text-xs font-semibold">
            GitHub:{' '}
            <a
              href="https://github.com/Codernoob000/cartpilot-voice"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-venice-dark"
            >
              github.com/Codernoob000/cartpilot-voice
            </a>
          </p>
        </section>
      </div>

      <button
        onClick={() => { requestLocation(); onStart() }}
        aria-label="Pulse Cart — tap to start listening"
        className="fixed bottom-5 right-5 z-10 flex h-16 w-16 items-center justify-center rounded-full border-[2.5px] border-ink bg-lemon shadow-[4px_4px_0_#1C1917] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#1C1917]"
      >
        <PulseCart size={34} />
      </button>
    </div>
  )
}
