import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mountain, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import LoadingScreen from '../components/ui/LoadingScreen'

// A fixed set of "stars" for the night-sky backdrop below — plain numbers
// (not random on every render) so they don't jump around whenever this
// component re-renders (e.g. on every keystroke in the form).
const STARS = [
  { top: '6%', left: '12%', delay: '0s' },
  { top: '14%', left: '82%', delay: '0.4s' },
  { top: '9%', left: '45%', delay: '0.8s' },
  { top: '22%', left: '68%', delay: '1.2s' },
  { top: '4%', left: '28%', delay: '0.2s' },
  { top: '18%', left: '8%', delay: '1.6s' },
  { top: '26%', left: '90%', delay: '0.6s' },
  { top: '11%', left: '58%', delay: '1s' },
  { top: '30%', left: '35%', delay: '1.4s' },
  { top: '16%', left: '20%', delay: '0.3s' },
  { top: '34%', left: '50%', delay: '1.8s' },
  { top: '38%', left: '15%', delay: '0.9s' },
  { top: '42%', left: '72%', delay: '0.5s' },
  { top: '24%', left: '4%', delay: '2s' },
  { top: '32%', left: '85%', delay: '1.1s' },
  { top: '46%', left: '40%', delay: '0.7s' },
  { top: '20%', left: '95%', delay: '1.5s' },
  { top: '8%', left: '65%', delay: '1.9s' },
]

// A fixed set of falling snowflakes — same reasoning as STARS above: fixed
// left/size/duration/delay so they don't reshuffle on every keystroke.
const SNOWFLAKES = [
  { left: '3%', size: 3, duration: '14s', delay: '0s' },
  { left: '9%', size: 2, duration: '11s', delay: '3s' },
  { left: '16%', size: 4, duration: '17s', delay: '1s' },
  { left: '23%', size: 2, duration: '12s', delay: '6s' },
  { left: '30%', size: 5, duration: '19s', delay: '2s' },
  { left: '37%', size: 3, duration: '13s', delay: '8s' },
  { left: '44%', size: 2, duration: '16s', delay: '4s' },
  { left: '51%', size: 4, duration: '10s', delay: '7s' },
  { left: '58%', size: 3, duration: '18s', delay: '0.5s' },
  { left: '64%', size: 2, duration: '14s', delay: '9s' },
  { left: '70%', size: 5, duration: '12s', delay: '3.5s' },
  { left: '76%', size: 3, duration: '20s', delay: '5s' },
  { left: '82%', size: 2, duration: '11s', delay: '10s' },
  { left: '88%', size: 4, duration: '15s', delay: '1.5s' },
  { left: '94%', size: 3, duration: '13s', delay: '6.5s' },
  { left: '6%', size: 2, duration: '17s', delay: '11s' },
  { left: '20%', size: 3, duration: '9s', delay: '4.5s' },
  { left: '34%', size: 2, duration: '15s', delay: '8.5s' },
  { left: '48%', size: 4, duration: '11s', delay: '2.5s' },
  { left: '62%', size: 3, duration: '19s', delay: '7.5s' },
  { left: '74%', size: 2, duration: '12s', delay: '0.8s' },
  { left: '86%', size: 5, duration: '16s', delay: '5.5s' },
  { left: '92%', size: 2, duration: '10s', delay: '9.5s' },
  { left: '12%', size: 3, duration: '18s', delay: '12s' },
]

// EDIT HERE — the error text shown for each Firebase error code. Add more
// codes here (as you hit them) to keep messages in plain English instead of
// Firebase's raw "auth/xyz" codes.
// Guide: Read_Me/HOW_TO_MAKE_CHANGES.md -> "Login / Account"
const ERROR_MESSAGES = {
  'auth/email-already-in-use': 'That email already has an account — try logging in instead.',
  'auth/invalid-email': "That doesn't look like a valid email address.",
  'auth/weak-password': 'Password needs to be at least 6 characters.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/too-many-requests': 'Too many attempts — wait a minute and try again.',
}

export default function LoginPage() {
  const { signUp, logIn, resetPassword, firebaseUser, loading } = useAuth()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [busy, setBusy] = useState(false)

  // Already signed in — either this page just finished a signup/login, or
  // Firebase remembered a session from before. Either way, don't keep
  // showing the form: hand off to App.jsx's RequireAuth, which knows
  // whether that lands you in the app or on the pending/removed screen.
  // Without this, a successful signup or login looked like "nothing
  // happened", because the URL never actually left /login.
  if (loading) return <LoadingScreen />
  if (firebaseUser) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setResetSent(false)
    setBusy(true)
    try {
      if (mode === 'signup') {
        await signUp(email.trim(), password, name.trim())
      } else {
        await logIn(email.trim(), password)
      }
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] ?? `Something went wrong (${err.code ?? 'unknown error'}) — try again.`)
    } finally {
      setBusy(false)
    }
  }

  // Forgets you don't need a password to change your password — this is
  // the real fix for "I forgot my password" or "I want to change the
  // Owner's password": type the email above, tap this, follow the emailed
  // link. Works for every account, including the Owner's own.
  async function handleForgotPassword() {
    setError('')
    setResetSent(false)
    if (!email.trim()) {
      setError('Type your email above first, then tap "Forgot password?" again.')
      return
    }
    try {
      await resetPassword(email)
      setResetSent(true)
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] ?? `Something went wrong (${err.code ?? 'unknown error'}) — try again.`)
    }
  }

  return (
    // Himachal "snowfall night camp" backdrop — see
    // Read_Me/HOW_TO_MAKE_CHANGES.md -> "Login / Account" for how to retheme
    // the gradient/moon/stars/snow/pines/SVG ridges below. Everything in
    // this decorative layer is plain Tailwind + inline SVG (no images, no
    // new dependencies), so it can't go stale or break offline. All of it
    // is sized in % / viewport units, so it scales the same way on a phone
    // as it does here — this app is used on mobile first.
    <div className="relative min-h-screen overflow-hidden bg-navy-950">
      <div className="absolute inset-0 bg-gradient-to-b from-[#050710] via-navy-900 to-[#0d1a2c]" />

      {/* Moon */}
      <div
        className="absolute right-[10%] top-[6%] h-16 w-16 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fdf6e3,#e8dcb8_60%,#cdbf94_100%)] shadow-[0_0_60px_20px_rgba(253,246,227,0.25),0_0_140px_60px_rgba(253,246,227,0.12)] sm:h-24 sm:w-24"
      />

      {STARS.map((star, index) => (
        <div
          key={index}
          className="absolute h-1 w-1 rounded-full bg-white/80 animate-pulse"
          style={{ top: star.top, left: star.left, animationDelay: star.delay }}
        />
      ))}

      <svg
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        className="absolute bottom-0 h-28 w-full opacity-40 sm:h-36"
      >
        <polygon
          className="fill-[#0d1a2c]"
          points="0,220 120,140 260,200 380,110 520,180 650,100 800,170 950,120 1100,190 1250,130 1440,190 1440,300 0,300"
        />
      </svg>
      <svg
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        className="absolute bottom-0 h-40 w-full opacity-70 sm:h-48"
      >
        <polygon
          className="fill-[#07101c]"
          points="0,260 150,170 300,230 450,140 600,210 760,130 920,200 1080,150 1240,220 1440,160 1440,300 0,300"
        />
      </svg>
      <svg viewBox="0 0 1440 300" preserveAspectRatio="none" className="absolute bottom-0 h-56 w-full sm:h-64">
        <polygon
          className="fill-[#050810]"
          points="0,300 110,180 200,235 330,140 460,215 590,160 720,240 870,150 1010,225 1150,170 1300,245 1440,190 1440,300 0,300"
        />
      </svg>

      {/* Pine-tree tree line */}
      <div className="absolute inset-x-0 bottom-0 flex h-12 items-end overflow-hidden sm:h-16">
        {Array.from({ length: 40 }).map((_, index) => (
          <div
            key={index}
            className={`mr-[10px] h-0 w-0 border-x-[10px] border-x-transparent sm:mr-[14px] sm:border-x-[14px] ${
              index % 2 === 0
                ? 'border-b-[42px] opacity-90 sm:border-b-[60px]'
                : 'border-b-[32px] opacity-75 sm:border-b-[46px]'
            } border-b-[#040609]`}
          />
        ))}
      </div>

      {/* Falling snow */}
      {SNOWFLAKES.map((flake, index) => (
        <div
          key={index}
          className="absolute top-[-10px] rounded-full bg-white/80 animate-snowfall"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
          }}
        />
      ))}

      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-6 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <Mountain className="mx-auto h-9 w-9 text-sunrise-400" />
          <p className="mt-2 font-display text-xl font-semibold text-white">TRIPVISER</p>
          <p className="text-sm text-slate-400">Himachal Expedition 2026</p>
        </motion.div>

        <div className="relative w-full max-w-sm">
          <div className="absolute -top-5 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full bg-sunrise-500/20 blur-2xl sm:h-48 sm:w-96" />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="relative w-full rounded-2xl border border-sunrise-400/20 bg-navy-800/80 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7),0_0_70px_-30px_rgba(242,153,74,0.3)] backdrop-blur-sm"
          >
          <div className="mb-4 flex rounded-full bg-white/5 p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-full py-1.5 transition-colors ${
                mode === 'login' ? 'bg-gradient-to-br from-sunrise-500 to-mountain-400 text-white' : 'text-slate-400'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-full py-1.5 transition-colors ${
                mode === 'signup' ? 'bg-gradient-to-br from-sunrise-500 to-mountain-400 text-white' : 'text-slate-400'
              }`}
            >
              Sign up
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {mode === 'signup' && (
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                required
                className="rounded-xl border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sunrise-400"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              required
              autoComplete="email"
              className="rounded-xl border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sunrise-400"
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full rounded-xl border border-white/10 bg-navy-900 px-3 py-2 pr-10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sunrise-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === 'login' && (
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-right text-xs text-sunrise-400 hover:underline"
              >
                Forgot password?
              </button>
            )}
          </div>

          {error && <p className="mt-3 text-xs text-status-disputed">{error}</p>}
          {resetSent && (
            <p className="mt-3 text-xs text-status-completed">
              Check {email.trim()} for a reset link — open it to set a new password.
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-4 w-full rounded-xl bg-gradient-to-br from-sunrise-500 to-sunrise-600 py-2.5 text-sm font-semibold text-white shadow-[0_10px_25px_-8px_rgba(242,153,74,0.55)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}
          </button>

          {mode === 'signup' && (
            <p className="mt-3 text-center text-[11px] text-slate-500">
              The trip Owner's account is already set up. Everyone else needs the Owner's
              approval from the Admin dashboard before they can get in.
            </p>
          )}
          </motion.form>
        </div>
      </div>
    </div>
  )
}
