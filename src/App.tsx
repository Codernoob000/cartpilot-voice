import { useState } from 'react'
import Home from './components/Home'
import Listening from './components/Listening'

type Screen = 'home' | 'listening' | 'verification'

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')

  if (screen === 'listening') {
    return <Listening onDone={() => setScreen('verification')} onBack={() => setScreen('home')} />
  }

  if (screen === 'verification') {
    return (
      <div className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-lg font-extrabold">Verification screen — next step</p>
        <button
          onClick={() => setScreen('listening')}
          className="mt-4 border-2 border-ink bg-venice px-5 py-3 font-display font-extrabold text-ink"
        >
          Back to listening
        </button>
      </div>
    )
  }

  return <Home onStart={() => setScreen('listening')} />
}