import { useEffect, useState } from 'react'
import { Wallet, Receipt, LogOut, CheckCircle2, KeyRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useExpenses } from '../lib/useExpenses'
import { usePayments } from '../lib/usePayments'
import { compressImageToDataUrl } from '../lib/compressImage'
import { computeBalances, formatPaise } from '../lib/splitwise'
import Avatar from '../components/ui/Avatar'
import Card from '../components/ui/Card'
import SectionHeading from '../components/ui/SectionHeading'
import StatusBadge from '../components/ui/StatusBadge'

const ROLE_LABEL = { owner: 'Owner', coordinator: 'Coordinator', member: 'Member' }

// EDIT HERE — the error text shown for each Firebase error code on the
// change-password form below. Guide: Read_Me/HOW_TO_MAKE_CHANGES.md ->
// "Login / Account".
const CHANGE_PASSWORD_ERRORS = {
  'auth/wrong-password': 'Current password is incorrect.',
  'auth/invalid-credential': 'Current password is incorrect.',
  'auth/weak-password': 'Password needs to be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts — wait a minute and try again.',
}

export default function ProfilePage() {
  const { firebaseUser, profile, activeMembers, logOut, changePassword } = useAuth()
  const { expenses } = useExpenses()
  const { requests, submitPaymentResponse, getProof } = usePayments()

  const memberIds = activeMembers.map((member) => member.uid)
  const balances = computeBalances(expenses, memberIds)
  const myBalance = balances[firebaseUser?.uid]?.balancePaise ?? 0

  return (
    <div className="flex flex-col gap-5 px-4 pt-4">
      <SectionHeading title="Profile" />

      <Card className="flex flex-col items-center gap-2 p-6 text-center">
        <Avatar name={profile?.name ?? 'Member'} size="lg" />
        <p className="font-display text-lg font-semibold text-white">{profile?.name ?? 'Member'}</p>
        <p className="text-sm text-slate-400">{ROLE_LABEL[profile?.role] ?? 'Member'}</p>
        <p className="text-xs text-slate-500">{profile?.email}</p>
      </Card>

      <div>
        <p className="mb-2 flex items-center gap-2 px-1 text-sm font-medium text-white">
          <Wallet className="h-4 w-4 text-mountain-400" /> Payment requests
        </p>
        {requests.length === 0 ? (
          <Card className="p-4">
            <p className="text-xs text-slate-500">No payment requests yet.</p>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {requests.map((request) => (
              <MyPaymentRequestCard
                key={request.requestId}
                request={request}
                myUid={firebaseUser?.uid}
                onSubmit={submitPaymentResponse}
                getProof={getProof}
              />
            ))}
          </div>
        )}
      </div>

      <Card className="p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-white">
          <Receipt className="h-4 w-4 text-mountain-400" /> Shared expenses balance
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Positive means the group owes you; negative means you owe the group. Full breakdown and
          settle-up suggestions are on Expenses.
        </p>
        <p
          className={`mt-3 font-display text-lg font-semibold ${
            myBalance > 0
              ? 'text-status-completed'
              : myBalance < 0
                ? 'text-status-disputed'
                : 'text-slate-500'
          }`}
        >
          {myBalance === 0 ? 'Settled' : `${myBalance > 0 ? '+' : '-'}${formatPaise(Math.abs(myBalance))}`}
        </p>
      </Card>

      <ChangePasswordCard changePassword={changePassword} />

      <button
        type="button"
        onClick={logOut}
        className="flex items-center justify-center gap-2 rounded-xl border border-white/10 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5"
      >
        <LogOut className="h-4 w-4" /> Log out
      </button>
    </div>
  )
}

// A member can submit their comment + photo exactly once per request — once
// `myPayment.status` leaves 'pending' there is no edit control shown at
// all, ever, matching firestore.rules granting create but never update on
// these docs. The only way back to the form below is the Owner deleting
// the entry from Admin, which resets the status back to 'pending'.
function MyPaymentRequestCard({ request, myUid, onSubmit, getProof }) {
  const myPayment = request.memberPayments.find((payment) => payment.uid === myUid) ?? {
    expectedAmountPaise: 0,
    amountPaidPaise: 0,
    status: 'pending',
  }
  const isLocked = myPayment.status !== 'pending'

  const [comment, setComment] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [proof, setProof] = useState(null)

  // Once locked, fetch this member's own already-submitted proof once —
  // just to show them what went through, not for editing.
  useEffect(() => {
    if (!isLocked) return
    let cancelled = false
    getProof(request.requestId, myUid).then((data) => {
      if (!cancelled) setProof(data)
    })
    return () => {
      cancelled = true
    }
  }, [isLocked, request.requestId, myUid, getProof])

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    try {
      setPhotoDataUrl(await compressImageToDataUrl(file))
    } catch (err) {
      setError(err.message)
      setPhotoDataUrl(null)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!comment.trim()) {
      setError('A comment is required.')
      return
    }
    setError('')
    setBusy(true)
    onSubmit(request.requestId, {
      expectedAmountPaise: myPayment.expectedAmountPaise,
      comment: comment.trim(),
      photoDataUrl: photoDataUrl ?? null,
    })
      .catch((err) => {
        window.alert(
          `Could not submit this (${err.code ?? err.message ?? 'unknown error'}) — make sure the latest firestore.rules has been published in the Firebase console.`,
        )
      })
      .finally(() => setBusy(false))
  }

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-white">{request.title}</p>
        <StatusBadge status={myPayment.status} />
      </div>
      {request.note && <p className="mt-1 text-xs text-slate-500">{request.note}</p>}
      <p className="mt-2 font-display text-lg font-semibold text-white">
        {formatPaise(myPayment.expectedAmountPaise)}
      </p>

      {!isLocked && (
        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Comment ({comment.length}/200)
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value.slice(0, 200))}
              maxLength={200}
              rows={2}
              placeholder="e.g. Paid via UPI to the Owner"
              className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Screenshot / photo proof (optional)
            <input type="file" accept="image/*" onChange={handlePhotoChange} className="text-xs text-slate-400" />
          </label>
          {photoDataUrl && (
            <img src={photoDataUrl} alt="Payment proof preview" className="mt-1 h-28 w-full rounded-lg object-cover" />
          )}
          {error && <p className="text-xs text-status-disputed">{error}</p>}
          <p className="text-[11px] text-slate-500">
            You can only submit this once — if something's wrong, ask the Owner to delete it so
            you can redo it.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-mountain-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" /> {busy ? 'Submitting…' : "I've paid my share"}
          </button>
        </form>
      )}

      {isLocked && (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-xs text-slate-500">
            {myPayment.status === 'paid'
              ? 'Approved by the Owner.'
              : 'Submitted — waiting for the Owner to confirm this.'}
          </p>
          {proof && (
            <>
              <p className="rounded-lg bg-white/5 p-2.5 text-xs text-slate-300">{proof.comment}</p>
              {proof.photoDataUrl && (
                <img src={proof.photoDataUrl} alt="Your submitted proof" className="h-28 w-full rounded-lg object-cover" />
              )}
            </>
          )}
        </div>
      )}
    </Card>
  )
}

function ChangePasswordCard({ changePassword }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setDone(false)
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password don't match.")
      return
    }
    if (newPassword.length < 6) {
      setError('New password needs to be at least 6 characters.')
      return
    }
    setBusy(true)
    changePassword(currentPassword, newPassword)
      .then(() => {
        setDone(true)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
      })
      .catch((err) => {
        setError(CHANGE_PASSWORD_ERRORS[err.code] ?? `Something went wrong (${err.code ?? 'unknown error'}) — try again.`)
      })
      .finally(() => setBusy(false))
  }

  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <KeyRound className="h-4 w-4 text-mountain-400" /> Change password
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Change your own login password right here, any time — no email link needed. (Changing
        your login email is a separate, rarer process — see Read_Me/HOW_TO_MAKE_CHANGES.md.)
      </p>
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
        <input
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          placeholder="Current password"
          required
          autoComplete="current-password"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-mountain-400"
        />
        <input
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="New password"
          required
          minLength={6}
          autoComplete="new-password"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-mountain-400"
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          placeholder="Confirm new password"
          required
          minLength={6}
          autoComplete="new-password"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-mountain-400"
        />
        {error && <p className="text-xs text-status-disputed">{error}</p>}
        {done && <p className="text-xs text-status-completed">Password changed.</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-mountain-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-60"
        >
          {busy ? 'Please wait…' : 'Change password'}
        </button>
      </form>
    </Card>
  )
}
