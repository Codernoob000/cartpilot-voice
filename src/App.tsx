import { useState } from 'react'
import Home from './components/Home'
import Listening from './components/Listening'
import Verification from './components/Verification'
import Checking from './components/Checking'
import Proposal from './components/Proposal'
type Screen = 'home' | 'listening' | 'verification' | 'checking' | 'proposal'

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')

  if (screen === 'listening') {
    return <Listening onDone={() => setScreen('verification')} onBack={() => setScreen('home')} />
  }

  if (screen === 'verification') {
    return <Verification onConfirm={() => setScreen('checking')} onBack={() => setScreen('listening')} />
  }

  if (screen === 'checking') {
    return <Checking onDone={() => setScreen('proposal')} onBack={() => setScreen('verification')} />
  }

  if (screen === 'proposal') {
  return <Proposal onDone={() => setScreen('home')} onBack={() => setScreen('checking')} />
}

  return <Home onStart={() => setScreen('listening')} />
}