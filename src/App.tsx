import { useState } from 'react'
import Home from './components/Home'
import Listening from './components/Listening'
import Verification from './components/Verification'
import Checking from './components/Checking'
import Proposal from './components/Proposal'
import type { MatchedItem } from './engine'
import type { PricedResult } from './lib/flow'

type Screen = 'home' | 'listening' | 'verification' | 'checking' | 'proposal'

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [transcript, setTranscript] = useState('')
  const [items, setItems] = useState<MatchedItem[]>([])
  const [result, setResult] = useState<PricedResult | null>(null)

  if (screen === 'listening') {
    return (
      <Listening
        onDone={(text) => { setTranscript(text); setScreen('verification') }}
        onBack={() => setScreen('home')}
      />
    )
  }

  if (screen === 'verification') {
    return (
      <Verification
        transcript={transcript}
        onConfirm={(confirmed) => { setItems(confirmed); setScreen('checking') }}
        onBack={() => setScreen('listening')}
      />
    )
  }

  if (screen === 'checking') {
    return (
      <Checking
        items={items}
        onDone={(r) => { setResult(r); setScreen('proposal') }}
        onBack={() => setScreen('verification')}
      />
    )
  }

  if (screen === 'proposal' && result) {
    return <Proposal result={result} onDone={() => setScreen('home')} onBack={() => setScreen('verification')} />
  }

  return <Home onStart={() => setScreen('listening')} />
}
