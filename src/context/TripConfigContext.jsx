import { createContext, useContext, useEffect, useState } from 'react'
import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuth } from './AuthContext'
import { trip as defaultTripConfig } from '../data/mockTrip'

// Centralizes every trip-specific fact (name, dates, destinations, member
// count) in one editable place, so Super Admin can reconfigure it from the
// UI and the whole app can be reused for a future trip without code
// changes. Backed by the settings/trip Firestore document — mockTrip.js is
// now only the one-time seed/offline fallback shown until that document's
// first live snapshot arrives, and whichever fields the Owner never saves
// (e.g. destinations, coverImage) just keep coming from that same fallback.
// Guide: Read_Me/HOW_TO_MAKE_CHANGES.md -> "Trip settings (Super Admin)"
const TripConfigContext = createContext(null)

export function TripConfigProvider({ children }) {
  const { firebaseUser } = useAuth()
  const [tripConfig, setTripConfig] = useState(defaultTripConfig)

  // Same live-listener shape as every other Firestore hook in this app
  // (useLocationSharing, usePayments, ...): gated on being logged in, so it
  // never attempts a read the rules would deny pre-login.
  useEffect(() => {
    if (!firebaseUser) return
    return onSnapshot(doc(db, 'settings', 'trip'), (snap) => {
      if (snap.exists()) setTripConfig((current) => ({ ...current, ...snap.data() }))
    })
  }, [firebaseUser])

  // Owner-only — also enforced server-side by firestore.rules. Every open
  // tab (including this one) picks the change up live through the listener
  // above, so there's no local-only echo to keep in sync by hand.
  function updateTripConfig(partial) {
    return setDoc(doc(db, 'settings', 'trip'), partial, { merge: true })
  }

  return (
    <TripConfigContext.Provider value={{ tripConfig, updateTripConfig }}>
      {children}
    </TripConfigContext.Provider>
  )
}

export function useTripConfig() {
  const context = useContext(TripConfigContext)
  if (!context) throw new Error('useTripConfig must be used inside <TripConfigProvider>')
  return context
}
