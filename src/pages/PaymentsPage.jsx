import { Train } from 'lucide-react'
import { trainTickets } from '../data/mockTrainTickets'
import { usePayments } from '../lib/usePayments'
import PaymentSummaryCard from '../components/payments/PaymentSummaryCard'
import MemberPaymentRow from '../components/payments/MemberPaymentRow'
import SectionHeading from '../components/ui/SectionHeading'
import Card from '../components/ui/Card'
import StatusBadge from '../components/ui/StatusBadge'

export default function PaymentsPage() {
  const { requests, totalExpectedPaise, totalCollectedPaise } = usePayments()

  return (
    <div className="flex flex-col gap-6 px-4 pt-4">
      <div>
        <SectionHeading title="Payments" subtitle="Every payment request the Owner has posted" />
        {requests.length === 0 ? (
          <Card className="p-4">
            <p className="text-xs text-slate-500">
              No payment requests yet — the Owner posts one from Admin.
            </p>
          </Card>
        ) : (
          <div className="flex flex-col gap-5">
            {requests.length > 1 && (
              <PaymentSummaryCard
                title="All requests combined"
                totalExpectedPaise={totalExpectedPaise}
                totalCollectedPaise={totalCollectedPaise}
              />
            )}
            {requests.map((request) => (
              <div key={request.requestId}>
                <PaymentSummaryCard
                  title={request.title}
                  totalExpectedPaise={request.amountPaise}
                  totalCollectedPaise={request.totalCollectedPaise}
                />
                {request.note && <p className="mt-2 text-xs text-slate-500">{request.note}</p>}
                <div className="mt-3 flex flex-col gap-2">
                  {request.memberPayments.map((payment) => (
                    <MemberPaymentRow key={payment.uid} member={payment} payment={payment} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <SectionHeading title="Train tickets" />
        <div className="flex flex-col gap-3">
          {trainTickets.map((ticket) => (
            <Card key={ticket.bookingId} className="p-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-medium text-white">
                  <Train className="h-4 w-4 text-mountain-400" /> {ticket.trainName}
                </p>
                <StatusBadge status={ticket.paymentStatus} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                {ticket.boardingStation} → {ticket.destinationStation} · {ticket.departureDate} ·{' '}
                {ticket.departureTime}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PNR {ticket.pnr} — booking status {ticket.bookingStatus.replace('_', ' ')}, to be
                confirmed against the voucher.
              </p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
