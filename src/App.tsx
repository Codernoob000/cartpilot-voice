import { useState } from 'react'
import Home from './components/Home'

export default function App() {
  const [screen, setScreen] = useState<'home' | 'listening'>('home')

  if (screen === 'listening') {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5">
        <p className="text-lg font-semibold">Listening screen — next step</p>
        <button
          onClick={() => setScreen('home')}
          className="mt-4 bg-venice px-5 py-3 font-semibold text-white"
        >
          Back home
        </button>
      </div>
    )
  }

  return <Home onStart={() => setScreen('listening')} />
}