import { CalendarCheck, MapPin, Wallet, Receipt } from 'lucide-react'
import TripHeaderCard from '../components/home/TripHeaderCard'
import DashboardCard from '../components/home/DashboardCard'
import AnnouncementPreview from '../components/home/AnnouncementPreview'
import SectionHeading from '../components/ui/SectionHeading'
import { useTripConfig } from '../context/TripConfigContext'
import { itineraryDays } from '../data/mockItinerary'
import { useAnnouncements } from '../lib/useAnnouncements'
import { useExpenses } from '../lib/useExpenses'
import { usePayments } from '../lib/usePayments'
import { formatPaise } from '../lib/splitwise'
import { getActiveDayNumber, getTripPhase } from '../lib/dateTime'

export default function HomePage() {
  const { tripConfig } = useTripConfig()
  const { announcements } = useAnnouncements()
  const { expenses } = useExpenses()
  const { requests } = usePayments()
  const phase = getTripPhase(tripConfig)
  const activeDayNumber = getActiveDayNumber(itineraryDays)
  const activeDay = itineraryDays.find((day) => day.dayNumber === activeDayNumber)
  // Before the trip there's no activeDay yet, so preview Day 1. After the
  // trip there's no activeDay either (today's date is past every itinerary
  // day) — show the last day instead, so these cards don't keep pointing
  // at Day 1 forever once the trip is actually over.
  const highlightedDay =
    activeDay ?? (phase === 'after' ? itineraryDays[itineraryDays.length - 1] : itineraryDays[0])

  const totalExpensesPaise = expenses.reduce((sum, expense) => sum + expense.amountInPaise, 0)
  const allMemberPayments = requests.flatMap((request) => request.memberPayments)
  const pendingPayments = allMemberPayments.filter((payment) => payment.status !== 'paid').length
  const pendingPaymentsValue =
    requests.length === 0 ? 'None yet' : `${pendingPayments} of ${allMemberPayments.length}`

  return (
    <div className="flex flex-col gap-5 pb-4">
      <div className="md:px-4 md:pt-4">
        <TripHeaderCard trip={tripConfig} />
      </div>

      <div className="grid grid-cols-2 gap-3 px-4 md:grid-cols-4">
        <DashboardCard
          index={0}
          to="/journey"
          icon={MapPin}
          label={phase === 'before' ? 'Starting point' : phase === 'after' ? 'Trip ended at' : 'Current destination'}
          value={phase === 'before' ? highlightedDay.startLocation : highlightedDay.endLocation}
        />
        <DashboardCard
          index={1}
          to={`/itinerary#day-${highlightedDay.dayNumber}`}
          icon={CalendarCheck}
          label={phase === 'before' ? 'Day 1 plan' : phase === 'after' ? 'Trip completed' : "Today's plan"}
          value={`Day ${highlightedDay.dayNumber} · ${highlightedDay.title}`}
        />
        <DashboardCard
          index={2}
          to="/expenses"
          icon={Receipt}
          label="Group expenses so far"
          value={formatPaise(totalExpensesPaise)}
          hint={`${expenses.length} expenses logged`}
        />
        <DashboardCard
          index={3}
          to="/payments"
          icon={Wallet}
          label="Pending payments"
          value={pendingPaymentsValue}
          hint="Transport contribution"
        />
      </div>

      <div className="px-4">
        <SectionHeading title="Announcements" subtitle="Latest updates from the trip owner" />
        <AnnouncementPreview announcements={announcements} />
      </div>
    </div>
  )
}
