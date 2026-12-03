// LOGIC FILE — Firestore wiring for real per-member trip payments: the
// Owner can post any number of separate payment requests over the trip
// (e.g. "Hotel advance", then later "Bus fare"), each split evenly across
// however many active members exist right now. A member can submit their
// comment + proof photo exactly once per request — enforced by
// firestore.rules granting `create` but never `update` to a member on
// their own response/proof docs, so this isn't just a UI suggestion. Don't
// hand-edit unless you're changing how payment tracking works. See
// Read_Me/HOW_TO_MAKE_CHANGES.md -> "Payments" / "Admin" / "Profile".
import { useEffect, useState } from 'react'
import {
  collection,
  collectionGroup,
  addDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebase'
import { equalSplit } from './splitwise'
import { useAuth } from '../context/AuthContext'

export function usePayments() {
  const { firebaseUser, activeMembers } = useAuth()
  const [rawRequests, setRawRequests] = useState([])
  const [responses, setResponses] = useState([])
  const [loading, setLoading] = useState(true)

  // Every payment request the Owner has ever posted, newest first — same
  // live-list pattern as useExpenses.js/useAnnouncements.js.
  useEffect(() => {
    if (!firebaseUser) {
      setRawRequests([])
      setLoading(false)
      return
    }
    const requestsQuery = query(collection(db, 'paymentRequests'), orderBy('createdAt', 'desc'))
    return onSnapshot(requestsQuery, (snap) => {
      setRawRequests(snap.docs.map((d) => ({ requestId: d.id, ...d.data() })))
      setLoading(false)
    })
  }, [firebaseUser])

  // One collectionGroup listener covers every request's responses at
  // once, instead of one listener per request — status + amount are
  // group-readable by design (see firestore.rules), so this is the same
  // data for everyone, just re-grouped by requestId below.
  useEffect(() => {
    if (!firebaseUser) {
      setResponses([])
      return
    }
    return onSnapshot(collectionGroup(db, 'responses'), (snap) => {
      setResponses(
        snap.docs.map((d) => ({ requestId: d.ref.parent.parent.id, uid: d.id, ...d.data() })),
      )
    })
  }, [firebaseUser])

  const responsesByRequest = {}
  responses.forEach((response) => {
    const bucket = (responsesByRequest[response.requestId] ??= {})
    bucket[response.uid] = response
  })

  // The live roster's current size decides everyone's even split — add or
  // remove a traveller on Group/Admin and every share on every request
  // updates automatically, no re-typing a headcount by hand. Reuses the
  // exact same remainder-safe splitting math Expenses already uses.
  const requests = rawRequests.map((request) => {
    const shares =
      activeMembers.length > 0
        ? equalSplit(request.amountPaise, activeMembers.map((member) => member.uid))
        : {}
    const responsesForRequest = responsesByRequest[request.requestId] ?? {}
    const memberPayments = activeMembers.map((member) => {
      const record = responsesForRequest[member.uid]
      return {
        uid: member.uid,
        name: member.name,
        expectedAmountPaise: shares[member.uid] ?? 0,
        amountPaidPaise: record?.amountPaidPaise ?? 0,
        status: record?.status ?? 'pending',
      }
    })
    const totalCollectedPaise = memberPayments.reduce((sum, p) => sum + p.amountPaidPaise, 0)
    return { ...request, sharesByUid: shares, memberPayments, totalCollectedPaise }
  })

  const totalExpectedPaise = requests.reduce((sum, r) => sum + r.amountPaise, 0)
  const totalCollectedPaise = requests.reduce((sum, r) => sum + r.totalCollectedPaise, 0)
  const needsReview = requests.reduce(
    (sum, r) => sum + r.memberPayments.filter((p) => p.status === 'under_verification').length,
    0,
  )

  // Owner-only — also enforced server-side by firestore.rules, so this
  // can't be bypassed by someone editing the frontend JS.
  function createPaymentRequest({ title, note, amountPaise }) {
    return addDoc(collection(db, 'paymentRequests'), {
      title,
      note,
      amountPaise,
      createdBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
    })
  }

  // Self-only, and self-only exactly ONCE — firestore.rules grants a
  // member `create` on their own response/proof docs but never `update`,
  // so after this succeeds the only way to change it again is the Owner
  // deleting it via resetMemberPayment below. Writes both docs in one
  // batch so a member is never left with one half of a submission (e.g. a
  // response with no matching proof) if the connection drops mid-write.
  function submitPaymentResponse(requestId, { expectedAmountPaise, comment, photoDataUrl }) {
    const batch = writeBatch(db)
    batch.set(doc(db, 'paymentRequests', requestId, 'responses', firebaseUser.uid), {
      amountPaidPaise: expectedAmountPaise,
      status: 'under_verification',
      updatedAt: serverTimestamp(),
    })
    batch.set(doc(db, 'paymentRequests', requestId, 'proofs', firebaseUser.uid), {
      comment,
      photoDataUrl,
      createdAt: serverTimestamp(),
    })
    return batch.commit()
  }

  // Owner-only — same one-shot response+proof pair as submitPaymentResponse
  // above, just typed in by the Owner instead of the member themselves
  // (e.g. the member sent a screenshot over WhatsApp instead of using the
  // app). Goes straight to 'paid' rather than 'under_verification' — the
  // Owner is the one entering it, so there's no one left to review it
  // against. Still saves the comment/photo as the proof record either way,
  // so there's a paper trail of what was entered and for whom.
  function submitPaymentOnBehalf(requestId, uid, amountPaidPaise, { comment, photoDataUrl }) {
    const batch = writeBatch(db)
    batch.set(doc(db, 'paymentRequests', requestId, 'responses', uid), {
      amountPaidPaise,
      status: 'paid',
      updatedAt: serverTimestamp(),
    })
    batch.set(doc(db, 'paymentRequests', requestId, 'proofs', uid), {
      comment,
      photoDataUrl: photoDataUrl ?? null,
      createdAt: serverTimestamp(),
    })
    return batch.commit()
  }

  // Owner-only — confirms a self-reported payment as genuinely received.
  // The status becomes publicly visible as 'paid' on Payments/Home; the
  // comment+photo this was approved from stays visible only to the Owner
  // and that one member (see getProof below).
  function approvePayment(requestId, uid) {
    return setDoc(
      doc(db, 'paymentRequests', requestId, 'responses', uid),
      { status: 'paid', updatedAt: serverTimestamp() },
      { merge: true },
    )
  }

  // Owner-only — marks someone paid directly (e.g. they paid you in cash
  // outside the app), with no self-report or proof needed at all. Also
  // doubles as a correction tool for an existing record.
  function markPaidDirectly(requestId, uid, amountPaidPaise) {
    return setDoc(
      doc(db, 'paymentRequests', requestId, 'responses', uid),
      { amountPaidPaise, status: 'paid', updatedAt: serverTimestamp() },
      { merge: true },
    )
  }

  // Owner-only — the ONLY way a member's one-time submission ever gets
  // undone. Deletes both the response and the proof (if any), resetting
  // them to blank so they can submit fresh from scratch.
  function resetMemberPayment(requestId, uid) {
    const batch = writeBatch(db)
    batch.delete(doc(db, 'paymentRequests', requestId, 'responses', uid))
    batch.delete(doc(db, 'paymentRequests', requestId, 'proofs', uid))
    return batch.commit()
  }

  // Owner-only — removes a whole payment request (wrong amount, wrong
  // title, no longer needed). Firestore never deletes subcollections on
  // its own when a parent doc is deleted, so every existing response and
  // proof under this request is fetched and deleted in the SAME batch as
  // the request itself — otherwise they'd linger as orphaned documents
  // nobody can reach from the UI anymore.
  async function deletePaymentRequest(requestId) {
    const [responsesSnap, proofsSnap] = await Promise.all([
      getDocs(collection(db, 'paymentRequests', requestId, 'responses')),
      getDocs(collection(db, 'paymentRequests', requestId, 'proofs')),
    ])
    const batch = writeBatch(db)
    responsesSnap.docs.forEach((d) => batch.delete(d.ref))
    proofsSnap.docs.forEach((d) => batch.delete(d.ref))
    batch.delete(doc(db, 'paymentRequests', requestId))
    return batch.commit()
  }

  // Fetched on demand, never kept live — a proof photo can be ~700KB, so
  // this only downloads one when the Owner actually opens that member's
  // review row (or a member revisits their own already-submitted proof),
  // not every time any proof anywhere changes.
  async function getProof(requestId, uid) {
    const snap = await getDoc(doc(db, 'paymentRequests', requestId, 'proofs', uid))
    return snap.exists() ? snap.data() : null
  }

  return {
    requests,
    totalExpectedPaise,
    totalCollectedPaise,
    needsReview,
    loading,
    createPaymentRequest,
    deletePaymentRequest,
    submitPaymentResponse,
    submitPaymentOnBehalf,
    approvePayment,
    markPaidDirectly,
    resetMemberPayment,
    getProof,
  }
}
