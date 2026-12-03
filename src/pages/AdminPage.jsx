import { useState } from 'react'
import {
  ShieldAlert,
  Users,
  Wallet,
  Receipt,
  Megaphone,
  Settings,
  Save,
  Plus,
  UserCheck,
  MapPin,
  IndianRupee,
  CheckCircle2,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTripConfig } from '../context/TripConfigContext'
import { useLocationSharing } from '../lib/useLocationSharing'
import { useExpenses } from '../lib/useExpenses'
import { usePayments } from '../lib/usePayments'
import { useAnnouncements } from '../lib/useAnnouncements'
import { compressImageToDataUrl } from '../lib/compressImage'
import { formatPaise } from '../lib/splitwise'
import Card from '../components/ui/Card'
import SectionHeading from '../components/ui/SectionHeading'
import EmptyState from '../components/ui/EmptyState'
import ProgressBar from '../components/ui/ProgressBar'
import Avatar from '../components/ui/Avatar'
import StatusBadge from '../components/ui/StatusBadge'

export default function AdminPage() {
  const { isOwner, members, activeMembers, approveMember, removeMember, setMemberLocationOverride } = useAuth()
  const { tripConfig, updateTripConfig } = useTripConfig()
  const { sharingEnabled, setSharingEnabled } = useLocationSharing()
  const { expenses } = useExpenses()
  const {
    requests,
    totalExpectedPaise,
    totalCollectedPaise,
    needsReview,
    createPaymentRequest,
    deletePaymentRequest,
    approvePayment,
    markPaidDirectly,
    submitPaymentOnBehalf,
    resetMemberPayment,
    getProof,
  } = usePayments()
  const { announcements, postAnnouncement, deleteAnnouncement } = useAnnouncements()

  if (!isOwner) {
    return (
      <div className="px-4 pt-4">
        <EmptyState
          icon={ShieldAlert}
          title="Owner access required"
          description="Only the trip Owner (the first person who signed up) can see this dashboard."
        />
      </div>
    )
  }

  const pendingMembers = members.filter((member) => !member.active)
  const totalExpensePaise = expenses.reduce((sum, expense) => sum + expense.amountInPaise, 0)
  const collectionPct = totalExpectedPaise > 0 ? Math.round((totalCollectedPaise / totalExpectedPaise) * 100) : 0

  function handleApprove(uid) {
    approveMember(uid).catch(() => {
      window.alert('Could not approve them — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  function handleReject(member) {
    const ok = window.confirm(
      `Reject ${member.name}'s sign-up?\n\nThis deletes their request. Their login still works if they try again later — only their traveller slot is removed.`,
    )
    if (!ok) return
    removeMember(member.uid).catch(() => {
      window.alert('Could not reject them — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  function handleToggleSharing() {
    setSharingEnabled(!sharingEnabled).catch(() => {
      window.alert('Could not change this — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  function handleSetOverride(uid, override) {
    setMemberLocationOverride(uid, override).catch(() => {
      window.alert('Could not change this — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  // These three `return` their promise (instead of firing it and forgetting)
  // so PaymentReviewRow's busy state below can actually wait on them — that
  // wait is what makes Approve/Mark paid/Reset show "…ing" instead of
  // sitting there looking unresponsive until Firestore's round-trip lands.
  function handleApprovePayment(requestId, payment) {
    return approvePayment(requestId, payment.uid).catch(() => {
      window.alert('Could not approve this — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  // These two deliberately don't window.alert() on failure — a browser can
  // silently suppress repeated alert() popups after several have already
  // shown on the same page load (e.g. Chrome's own "prevent this page from
  // creating additional dialogs" checkbox, easy to tap by accident on
  // mobile), which is exactly what made a real permission-denied look like
  // "nothing happens" during testing. PaymentReviewRow shows the error
  // inline instead, so it can't be silently swallowed. See PROJECT_PLAN.md
  // §10.22.
  function handleMarkPaidDirectly(requestId, payment) {
    return markPaidDirectly(requestId, payment.uid, payment.expectedAmountPaise)
  }

  function handleSubmitOnBehalf(requestId, payment, { comment, photoDataUrl }) {
    return submitPaymentOnBehalf(requestId, payment.uid, payment.expectedAmountPaise, { comment, photoDataUrl })
  }

  function handleResetPayment(requestId, payment) {
    const ok = window.confirm(
      `Reset ${payment.name}'s submission for this request?\n\nThis deletes their comment and photo — they'll need to redo it from scratch.`,
    )
    if (!ok) return Promise.resolve()
    return resetMemberPayment(requestId, payment.uid).catch(() => {
      window.alert('Could not reset this — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  // Deletes the WHOLE request (not just one member's submission — that's
  // Reset above). Distinct confirm wording on purpose, so the Owner never
  // mixes the two up.
  function handleDeletePaymentRequest(request) {
    const ok = window.confirm(
      `Delete "${request.title}" (${formatPaise(request.amountPaise)})? This removes it for everyone, including any comments/photos already submitted for it — this can't be undone.`,
    )
    if (!ok) return Promise.resolve()
    return deletePaymentRequest(request.requestId).catch((error) => {
      window.alert('Could not delete this — make sure the latest firestore.rules has been published in the Firebase console.')
      throw error
    })
  }

  function handleDeleteAnnouncement(announcement) {
    const ok = window.confirm(`Delete the announcement "${announcement.title}"? This can't be undone.`)
    if (!ok) return
    deleteAnnouncement(announcement.announcementId).catch(() => {
      window.alert('Could not delete it — make sure the latest firestore.rules has been published in the Firebase console.')
    })
  }

  return (
    <div className="flex flex-col gap-5 px-4 pt-4">
      <SectionHeading title="Admin Dashboard" subtitle="Owner-only overview — manage the whole trip from here" />

      <TripSettingsCard tripConfig={tripConfig} onSave={updateTripConfig} />

      <PendingApprovalsCard pendingMembers={pendingMembers} onApprove={handleApprove} onReject={handleReject} />

      <LocationSharingCard sharingEnabled={sharingEnabled} onToggle={handleToggleSharing} />

      <LocationOverridesCard members={activeMembers} onSetOverride={handleSetOverride} />

      <AddPaymentRequestCard
        requests={requests}
        onCreate={createPaymentRequest}
        onDelete={handleDeletePaymentRequest}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Users} label="Active" value={`${activeMembers.length} / ${tripConfig.totalMembers}`} />
        <StatCard icon={Wallet} label="Collected" value={`${collectionPct}%`} />
        <StatCard icon={Receipt} label="Group spend" value={formatPaise(totalExpensePaise)} />
        <StatCard icon={ShieldAlert} label="Needs review" value={needsReview} />
      </div>

      <PaymentReviewCard
        requests={requests}
        onApprove={handleApprovePayment}
        onMarkPaid={handleMarkPaidDirectly}
        onSubmitOnBehalf={handleSubmitOnBehalf}
        onReset={handleResetPayment}
        getProof={getProof}
      />

      <AnnouncementsCard
        announcements={announcements}
        onPost={postAnnouncement}
        onDelete={handleDeleteAnnouncement}
      />

      <p className="text-center text-xs text-slate-500">
        Expense in-place editing and per-category budgets are still future Admin additions — for
        now, a wrong expense is fixed by delete + re-add.
      </p>
    </div>
  )
}

function PendingApprovalsCard({ pendingMembers, onApprove, onReject }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <UserCheck className="h-4 w-4 text-mountain-400" /> Pending approvals
        {pendingMembers.length > 0 && ` (${pendingMembers.length})`}
      </p>
      {pendingMembers.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          Nobody's waiting — anyone who signs up next shows up here first.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {pendingMembers.map((member) => (
            <div
              key={member.uid}
              className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-white">{member.name}</p>
                <p className="truncate text-xs text-slate-500">{member.email}</p>
                {member.createdAt?.toDate && (
                  <p className="text-[11px] text-slate-600">
                    Signed up {member.createdAt.toDate().toLocaleString()}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={() => onApprove(member.uid)}
                  className="rounded-lg bg-status-completed/20 px-2.5 py-1.5 text-xs font-medium text-status-completed transition-colors hover:bg-status-completed/30"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onReject(member)}
                  className="rounded-lg bg-status-disputed/20 px-2.5 py-1.5 text-xs font-medium text-status-disputed transition-colors hover:bg-status-disputed/30"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function LocationSharingCard({ sharingEnabled, onToggle }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <MapPin className="h-4 w-4 text-mountain-400" /> Live location sharing
      </p>
      <p className="mt-2 text-xs text-slate-500">
        You can always see everyone's last known location on Journey, switch or no switch. This
        turns it on (or off) for every other member too — their own location is still captured
        quietly either way, this only controls who's allowed to see it.
      </p>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-white/5 p-2.5">
        <span className="text-sm text-white">
          {sharingEnabled ? 'On — everyone can see each other' : 'Off — only you can see locations'}
        </span>
        <button
          type="button"
          onClick={onToggle}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            sharingEnabled
              ? 'bg-status-disputed/20 text-status-disputed hover:bg-status-disputed/30'
              : 'bg-status-completed/20 text-status-completed hover:bg-status-completed/30'
          }`}
        >
          {sharingEnabled ? 'Turn off' : 'Turn on'}
        </button>
      </div>
    </Card>
  )
}

function LocationOverridesCard({ members, onSetOverride }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <MapPin className="h-4 w-4 text-mountain-400" /> Per-member location override
      </p>
      <p className="mt-2 text-xs text-slate-500">
        Overrides the switch above for one person at a time — force someone visible while it's off
        for everyone else, or hide just them while it's on. Leave everyone else on "Follow switch".
      </p>
      {members.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No active travellers yet.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {members.map((member) => (
            <div key={member.uid} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar name={member.name} size="sm" />
                <p className="truncate text-sm text-white">{member.name}</p>
              </div>
              <select
                value={member.locationOverride === true ? 'on' : member.locationOverride === false ? 'off' : 'auto'}
                onChange={(event) => {
                  const value = event.target.value
                  onSetOverride(member.uid, value === 'auto' ? null : value === 'on')
                }}
                className="shrink-0 rounded-lg border border-white/10 bg-navy-900 px-2 py-1.5 text-xs text-white outline-none focus:border-mountain-400"
              >
                <option value="auto">Follow switch</option>
                <option value="on">Force on</option>
                <option value="off">Force off</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function AddPaymentRequestCard({ requests, onCreate, onDelete }) {
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [rupees, setRupees] = useState('')
  const [posting, setPosting] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    if (!title.trim() || !rupees) return
    setPosting(true)
    onCreate({ title: title.trim(), note: note.trim(), amountPaise: Math.round(Number(rupees) * 100) })
      .then(() => {
        setTitle('')
        setNote('')
        setRupees('')
      })
      .catch(() => {
        window.alert('Could not add this — make sure the latest firestore.rules has been published in the Firebase console.')
      })
      .finally(() => setPosting(false))
  }

  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <IndianRupee className="h-4 w-4 text-mountain-400" /> Payment requests
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Post as many separate charges as you need over the trip (hotel advance, bus fare, …) —
        each one splits evenly across however many active travellers there are right now. Change
        the headcount by approving/removing travellers above — every share updates on its own.
      </p>
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Title (e.g. Hotel advance)"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
        />
        <input
          type="text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Note (optional)"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
        />
        <div className="flex items-end gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs text-slate-400">
            Amount (₹)
            <input
              type="number"
              min="0"
              step="1"
              value={rupees}
              onChange={(event) => setRupees(event.target.value)}
              className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
            />
          </label>
          <button
            type="submit"
            disabled={posting}
            className="flex items-center justify-center gap-2 rounded-lg bg-mountain-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {posting ? 'Adding…' : 'Add'}
          </button>
        </div>
      </form>

      {requests.length > 0 && (
        <div className="mt-4 flex flex-col gap-1.5">
          {requests.map((request) => (
            <PaymentRequestRow key={request.requestId} request={request} onDelete={onDelete} />
          ))}
        </div>
      )}
    </Card>
  )
}

function PaymentRequestRow({ request, onDelete }) {
  const [deleting, setDeleting] = useState(false)

  // Each request's own per-person share, straight from its own stored
  // amount — shown right here so it's obvious at a glance that this
  // section is standalone and unaffected by any other request. (Uses the
  // smallest share so a 1-paisa remainder never overstates what "each"
  // person owes — see equalSplit() in splitwise.js.)
  const shareValues = Object.values(request.sharesByUid ?? {})
  const perPersonPaise = shareValues.length > 0 ? Math.min(...shareValues) : 0

  function handleDelete() {
    setDeleting(true)
    const result = onDelete(request)
    if (result && typeof result.finally === 'function') {
      result.finally(() => setDeleting(false))
    } else {
      setDeleting(false)
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2.5">
      <p className="truncate text-xs text-slate-300">{request.title}</p>
      <div className="flex shrink-0 items-center gap-2">
        <p className="text-xs text-slate-500">
          {formatPaise(request.amountPaise)}
          {shareValues.length > 0 && (
            <span className="text-slate-600"> · {formatPaise(perPersonPaise)} each</span>
          )}
        </p>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          aria-label={`Delete ${request.title}`}
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-status-disputed/20 hover:text-status-disputed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

function PaymentReviewCard({ requests, onApprove, onMarkPaid, onSubmitOnBehalf, onReset, getProof }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <Wallet className="h-4 w-4 text-mountain-400" /> Payment review
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Check a member's comment + photo before approving, mark someone paid directly if they
        paid you outside the app, or enter their comment/photo for them if they sent it to you
        another way. Resetting deletes their submission so they can redo it.
      </p>
      {requests.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No payment requests yet — add one above.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-4">
          {requests.map((request) => (
            <div key={request.requestId}>
              <p className="text-xs font-medium text-slate-400">{request.title}</p>
              <div className="mt-1.5 flex flex-col gap-2">
                {request.memberPayments.length === 0 ? (
                  <p className="text-xs text-slate-500">No active travellers yet.</p>
                ) : (
                  request.memberPayments.map((payment) => (
                    <PaymentReviewRow
                      key={payment.uid}
                      requestId={request.requestId}
                      payment={payment}
                      onApprove={onApprove}
                      onMarkPaid={onMarkPaid}
                      onSubmitOnBehalf={onSubmitOnBehalf}
                      onReset={onReset}
                      getProof={getProof}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function PaymentReviewRow({ requestId, payment, onApprove, onMarkPaid, onSubmitOnBehalf, onReset, getProof }) {
  const [expanded, setExpanded] = useState(false)
  const [proof, setProof] = useState(null)
  const [busy, setBusy] = useState(false)
  const [markPaidError, setMarkPaidError] = useState('')

  // Separate state for the "enter on their behalf" inline form below — the
  // Owner typing in a comment/photo the member sent some other way (e.g.
  // WhatsApp), instead of the member using the app themselves.
  const [onBehalfOpen, setOnBehalfOpen] = useState(false)
  const [onBehalfComment, setOnBehalfComment] = useState('')
  const [onBehalfPhoto, setOnBehalfPhoto] = useState(null)
  const [onBehalfBusy, setOnBehalfBusy] = useState(false)
  const [onBehalfError, setOnBehalfError] = useState('')

  function handleToggleProof() {
    if (!expanded && !proof) {
      getProof(requestId, payment.uid).then(setProof)
    }
    setExpanded((value) => !value)
  }

  // Shared by Approve/Mark paid/Reset below — without this, tapping one of
  // these gave no visible feedback until Firestore's round-trip landed and
  // the collectionGroup listener echoed the change back, which read as
  // "laggy" on a slower connection. Disabling + relabeling while busy fixes
  // that, and also stops a second tap from firing mid-write.
  function runAction(promise) {
    setBusy(true)
    promise.finally(() => setBusy(false))
  }

  // Mark paid doesn't go through runAction above — unlike Approve/Reset, a
  // failure here needs to show inline (see handleMarkPaidDirectly in the
  // parent for why), not just be swallowed.
  function handleMarkPaid() {
    setMarkPaidError('')
    setBusy(true)
    onMarkPaid(requestId, payment)
      .catch((error) => {
        setMarkPaidError(`Could not mark this paid (${error.code ?? error.message ?? 'unknown error'}).`)
      })
      .finally(() => setBusy(false))
  }

  async function handleOnBehalfPhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setOnBehalfError('')
    try {
      setOnBehalfPhoto(await compressImageToDataUrl(file))
    } catch (err) {
      setOnBehalfError(err.message)
      setOnBehalfPhoto(null)
    }
  }

  function handleSubmitOnBehalf() {
    if (!onBehalfComment.trim()) {
      setOnBehalfError('A comment is required.')
      return
    }
    setOnBehalfError('')
    setOnBehalfBusy(true)
    onSubmitOnBehalf(requestId, payment, {
      comment: onBehalfComment.trim(),
      photoDataUrl: onBehalfPhoto,
    })
      .then(() => {
        setOnBehalfOpen(false)
        setOnBehalfComment('')
        setOnBehalfPhoto(null)
      })
      .catch((error) => {
        setOnBehalfError(`Could not submit this (${error.code ?? error.message ?? 'unknown error'}).`)
      })
      .finally(() => setOnBehalfBusy(false))
  }

  return (
    <div className="rounded-xl2 bg-navy-800/40 p-3">
      <div className="flex items-center gap-3">
        <Avatar name={payment.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{payment.name}</p>
          <p className="text-xs text-slate-500">
            {formatPaise(payment.amountPaidPaise)} / {formatPaise(payment.expectedAmountPaise)}
          </p>
        </div>
        <StatusBadge status={payment.status} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {payment.status === 'under_verification' && (
          <button
            type="button"
            onClick={handleToggleProof}
            className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            {expanded ? 'Hide proof' : 'View proof'}
          </button>
        )}
        {payment.status === 'under_verification' && (
          <button
            type="button"
            onClick={() => runAction(onApprove(requestId, payment))}
            disabled={busy}
            className="flex items-center gap-1 rounded-lg bg-status-completed/20 px-2.5 py-1.5 text-xs font-medium text-status-completed transition-colors hover:bg-status-completed/30 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {busy ? 'Approving…' : 'Approve'}
          </button>
        )}
        {payment.status === 'pending' && (
          <button
            type="button"
            onClick={handleMarkPaid}
            disabled={busy}
            className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
          >
            {busy ? 'Marking…' : 'Mark paid'}
          </button>
        )}
        {payment.status === 'pending' && (
          <button
            type="button"
            onClick={() => setOnBehalfOpen((value) => !value)}
            className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
          >
            {onBehalfOpen ? 'Cancel' : 'Enter for them'}
          </button>
        )}
        {payment.status !== 'pending' && (
          <button
            type="button"
            onClick={() => runAction(onReset(requestId, payment))}
            disabled={busy}
            className="flex items-center gap-1 rounded-lg bg-status-disputed/20 px-2.5 py-1.5 text-xs font-medium text-status-disputed transition-colors hover:bg-status-disputed/30 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> {busy ? 'Resetting…' : 'Reset'}
          </button>
        )}
      </div>
      {markPaidError && <p className="mt-1.5 text-xs text-status-disputed">{markPaidError}</p>}
      {onBehalfOpen && (
        <div className="mt-2 flex flex-col gap-2 rounded-lg bg-white/5 p-2.5">
          <textarea
            value={onBehalfComment}
            onChange={(event) => setOnBehalfComment(event.target.value.slice(0, 200))}
            maxLength={200}
            rows={2}
            placeholder={`e.g. ${payment.name} paid via UPI, sent screenshot over WhatsApp`}
            className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-xs text-white outline-none focus:border-mountain-400"
          />
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Screenshot / photo proof (optional)
            <input
              type="file"
              accept="image/*"
              onChange={handleOnBehalfPhotoChange}
              className="text-xs text-slate-400"
            />
          </label>
          {onBehalfPhoto && (
            <img src={onBehalfPhoto} alt="Proof preview" className="h-28 w-full rounded-lg object-cover" />
          )}
          {onBehalfError && <p className="text-xs text-status-disputed">{onBehalfError}</p>}
          <p className="text-[11px] text-slate-500">
            This marks {payment.name} as paid right away — their status won't go through
            "under verification" first, since you're the one entering it.
          </p>
          <button
            type="button"
            onClick={handleSubmitOnBehalf}
            disabled={onBehalfBusy}
            className="flex items-center justify-center gap-2 rounded-lg bg-mountain-500 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-60"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {onBehalfBusy ? 'Submitting…' : 'Submit on their behalf'}
          </button>
        </div>
      )}
      {expanded && (
        <div className="mt-2 flex flex-col gap-2">
          {proof ? (
            <>
              <p className="rounded-lg bg-white/5 p-2.5 text-xs text-slate-300">{proof.comment}</p>
              {proof.photoDataUrl ? (
                <img
                  src={proof.photoDataUrl}
                  alt={`${payment.name}'s proof`}
                  className="h-32 w-full rounded-lg object-cover"
                />
              ) : (
                <p className="text-xs italic text-slate-600">No photo attached — comment only.</p>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Loading…</p>
          )}
        </div>
      )}
    </div>
  )
}

function AnnouncementsCard({ announcements, onPost, onDelete }) {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [posting, setPosting] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    if (!title.trim() || !message.trim()) return
    setPosting(true)
    onPost({ title: title.trim(), message: message.trim() })
      .then(() => {
        setTitle('')
        setMessage('')
      })
      .catch(() => {
        window.alert('Could not post this — make sure the latest firestore.rules has been published in the Firebase console.')
      })
      .finally(() => setPosting(false))
  }

  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <Megaphone className="h-4 w-4 text-mountain-400" /> Announcements
      </p>

      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Title"
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
        />
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Message everyone will see on Home"
          rows={2}
          className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
        />
        <button
          type="submit"
          disabled={posting}
          className="flex items-center justify-center gap-2 self-start rounded-lg bg-mountain-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> {posting ? 'Posting…' : 'Post'}
        </button>
      </form>

      <div className="mt-4 flex flex-col gap-2">
        {announcements.length === 0 ? (
          <p className="text-xs text-slate-500">Nothing posted yet.</p>
        ) : (
          announcements.map((item) => (
            <div
              key={item.announcementId}
              className="flex items-start justify-between gap-2 rounded-lg bg-white/5 p-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-white">{item.title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="shrink-0 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-status-disputed/20 hover:text-status-disputed"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}

function TripSettingsCard({ tripConfig, onSave }) {
  const [form, setForm] = useState({
    tripName: tripConfig.tripName,
    startDate: tripConfig.startDate,
    endDate: tripConfig.endDate,
    totalMembers: tripConfig.totalMembers,
  })
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function handleChange(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setSaved(false)
  }

  function handleSave(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    onSave({ ...form, totalMembers: Number(form.totalMembers) || tripConfig.totalMembers })
      .then(() => setSaved(true))
      .catch(() => {
        setError('Could not save — make sure the latest firestore.rules has been published in the Firebase console.')
      })
      .finally(() => setBusy(false))
  }

  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-white">
        <Settings className="h-4 w-4 text-mountain-400" /> Trip settings
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Only you can see or change this. Home, Group and Journey read from here live — it's also
        what makes this whole site reusable for a future trip, just by editing these fields.
      </p>

      <form onSubmit={handleSave} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Trip name
          <input
            type="text"
            value={form.tripName}
            onChange={(event) => handleChange('tripName', event.target.value)}
            className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            Start date
            <input
              type="date"
              value={form.startDate}
              onChange={(event) => handleChange('startDate', event.target.value)}
              className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-400">
            End date
            <input
              type="date"
              value={form.endDate}
              onChange={(event) => handleChange('endDate', event.target.value)}
              className="rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Total members
          <input
            type="number"
            min="1"
            value={form.totalMembers}
            onChange={(event) => handleChange('totalMembers', event.target.value)}
            className="w-24 rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-white outline-none focus:border-mountain-400"
          />
        </label>

        {error && <p className="text-xs text-status-disputed">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="flex items-center justify-center gap-2 self-start rounded-lg bg-mountain-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-mountain-400 disabled:opacity-60"
        >
          <Save className="h-4 w-4" /> {busy ? 'Saving…' : saved ? 'Saved' : 'Save changes'}
        </button>
      </form>

      <p className="mt-3 text-[11px] text-slate-500">
        Syncs live to everyone's Home, Group, Journey and Admin screens — no app update needed.
      </p>
    </Card>
  )
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <Card className="flex flex-col gap-1.5 p-4">
      <Icon className="h-4 w-4 text-mountain-400" />
      <p className="font-display text-lg font-semibold text-white">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </Card>
  )
}
