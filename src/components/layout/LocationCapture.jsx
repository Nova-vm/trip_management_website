// Renders nothing — mounted once in App.jsx for every logged-in, approved
// member, so a quiet "where am I right now" snapshot gets taken on login,
// periodically while the app stays open, and again the moment the tab/app
// comes back to the foreground (e.g. phone screen was off in a pocket).
// See src/lib/useLocationSharing.js (LOGIC FILE) for what this actually
// writes, and Read_Me/HOW_TO_MAKE_CHANGES.md -> "Journey" for the full
// feature. Periodic refresh added in PROJECT_PLAN.md §10.23 — before this,
// a pin was only ever as fresh as the last login or last time Journey was
// opened, which could be hours old on a moving trip.
import { useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { captureLocationForUser } from '../../lib/useLocationSharing'

// 3 minutes — frequent enough that a pin is never far behind reality on a
// moving bus/car, without polling GPS hardware so often it noticeably hurts
// battery over a multi-day trip with uncertain charging access. Browsers
// already pause setInterval while the tab/app is backgrounded, so this
// doesn't drain anything while it's not even open.
const REFRESH_INTERVAL_MS = 3 * 60 * 1000

export default function LocationCapture() {
  const { firebaseUser } = useAuth()

  useEffect(() => {
    if (!firebaseUser) return
    captureLocationForUser(firebaseUser.uid)

    const interval = setInterval(() => captureLocationForUser(firebaseUser.uid), REFRESH_INTERVAL_MS)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') captureLocationForUser(firebaseUser.uid)
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [firebaseUser])

  return null
}
