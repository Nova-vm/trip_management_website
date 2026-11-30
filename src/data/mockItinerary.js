// EDIT HERE — the day-by-day plan. Add/remove/edit a day by editing the
// objects in itineraryDays below: date, title, hotel, meals, activities,
// and "vibe" (travel/temple/snow/river/waterfall) which themes the
// Itinerary page's background for that day.
// Guide: Read_Me/HOW_TO_MAKE_CHANGES.md -> "Itinerary"
//
// Seeded from the Day 1-7 schedule in the spec (section 20). Times are
// planned placeholders pending the Day 1/2 clarification flagged in
// Read_Me/PROJECT_PLAN.md. All statuses start "upcoming" until the trip
// begins — nothing here is auto-marked "completed" by date alone.

// IMG holds only GENERIC fallback photos (used for travel/logistics stops,
// and for the handful of small local spots with no real photo findable
// online — see PROJECT_PLAN.md's dated entry on the itinerary photo fix).
// Every real, identifiable sightseeing spot below passes its own specific
// `image:` URL inline instead of reusing one of these — don't point a named
// landmark back at a generic IMG.* entry, that's the exact bug that was fixed.
const IMG = {
  road: 'https://images.unsplash.com/photo-1483728642387-6c3bdd6c93e5?q=80&w=1200&auto=format&fit=crop',
  temple: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?q=80&w=1200&auto=format&fit=crop',
  valley: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=1200&auto=format&fit=crop',
  river: 'https://images.unsplash.com/photo-1465189684280-6a8fa9b19a7a?q=80&w=1200&auto=format&fit=crop',
  waterfall: 'https://images.unsplash.com/photo-1434608519344-49d01f7d4f03?q=80&w=1200&auto=format&fit=crop',
  pass: 'https://images.unsplash.com/photo-1551632811-561732d1e306?q=80&w=1200&auto=format&fit=crop',
}

function activity(id, title, { location, start, end, image, optional = false, notes } = {}) {
  return {
    activityId: id,
    title,
    location,
    imageUrl: image ?? IMG.valley,
    plannedStart: start ?? null,
    plannedEnd: end ?? null,
    actualStart: null,
    actualEnd: null,
    status: 'upcoming',
    optional,
    extraCharge: optional,
    notes: notes ?? null,
  }
}

export const itineraryDays = [
  {
    dayId: 'day-1',
    dayNumber: 1,
    date: '2026-12-12',
    title: 'Delhi to Manali',
    vibe: 'travel',
    startLocation: 'Delhi',
    endLocation: 'Manali',
    description:
      'Overnight journey towards Manali. Exact departure time and transport mode to be confirmed against the voucher.',
    hotel: null,
    meals: 'Not specified',
    activities: [
      activity('a1-1', 'Departure from Delhi', {
        location: 'Delhi Railway Station (per voucher)',
        start: '17:00',
        image: IMG.road,
        notes: 'Transport mode to be confirmed — see open data questions.',
      }),
    ],
  },
  {
    dayId: 'day-2',
    dayNumber: 2,
    date: '2026-12-13',
    title: 'Manali Local Sightseeing',
    vibe: 'temple',
    startLocation: 'Manali',
    endLocation: 'Manali',
    description: 'Arrival and a full day covering Manali’s most-loved local spots.',
    hotel: 'Kullu Manali Inn',
    meals: 'Breakfast, Dinner',
    activities: [
      activity('a2-1', 'Hadimba Devi Temple', {
        location: 'Manali',
        image: 'https://upload.wikimedia.org/wikipedia/commons/b/bd/Famous_Devi_Hidimba_Temple.jpg',
      }),
      activity('a2-2', 'Ghatotkacha Temple', {
        location: 'Manali',
        image: IMG.temple,
        notes: 'No specific photo of this small shrine could be verified online — showing a generic temple photo instead.',
      }),
      activity('a2-3', 'Clubhouse', {
        location: 'Manali',
        image: 'https://upload.wikimedia.org/wikipedia/commons/a/a6/Club_House_Manali_%284%29_%2817179366639%29.jpg',
      }),
      activity('a2-4', 'Vashisht Hot Springs', {
        location: 'Manali',
        image: 'https://upload.wikimedia.org/wikipedia/commons/4/40/Vashisht_Temple%2C_Himachal_Pradesh.jpg',
      }),
    ],
  },
  {
    dayId: 'day-3',
    dayNumber: 3,
    date: '2026-12-14',
    title: 'Solang Valley',
    vibe: 'snow',
    startLocation: 'Manali',
    endLocation: 'Manali',
    description: 'Day trip to Solang Valley with optional adventure activities, weather permitting.',
    hotel: 'Kullu Manali Inn',
    meals: 'Breakfast, Dinner',
    activities: [
      activity('a3-1', 'Solang Valley', {
        location: 'Solang Valley',
        image: 'https://upload.wikimedia.org/wikipedia/commons/f/f1/Solang_Valley_%2CManali%2C_Himachal_Pardes%2C_India.JPG',
      }),
      activity('a3-2', 'Optional adventure activities', {
        location: 'Solang Valley',
        image: 'https://upload.wikimedia.org/wikipedia/commons/d/d2/Paragliders_at_Solang_Valley%2C_Manali.jpg',
        optional: true,
        notes: 'Subject to weather and additional charges.',
      }),
    ],
  },
  {
    dayId: 'day-4',
    dayNumber: 4,
    date: '2026-12-15',
    title: 'Manali → Kullu → Manikaran → Kasol',
    vibe: 'river',
    startLocation: 'Manali',
    endLocation: 'Kasol',
    description: 'Travel day covering Kullu, Manikaran and arrival at Kasol.',
    hotel: 'River View Camps, Kasol',
    meals: 'Breakfast, Dinner',
    activities: [
      activity('a4-1', 'Devlok Manali', {
        location: 'Manali',
        image: IMG.valley,
        notes: 'No specific photo of this spot could be verified online — showing a generic valley photo instead.',
      }),
      activity('a4-2', 'Vaishno Devi Temple', {
        location: 'Kullu',
        image: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Vaishno_Devi_Temple_-_Kullu_-_Himachal_Pradesh.jpg',
      }),
      activity('a4-3', 'Pashmina showrooms', {
        location: 'Kullu',
        image: 'https://upload.wikimedia.org/wikipedia/commons/c/c5/Kullu_Bazaar_Market_in_Himachal_Pradesh%2C1.jpg',
        notes: 'Shown with a real photo of the Kullu market area — no photo of a specific showroom could be verified online.',
      }),
      activity('a4-4', 'Optional rafting & paragliding', {
        location: 'Kullu',
        image: IMG.river,
        optional: true,
      }),
      activity('a4-5', 'Manikaran Gurudwara & Hot Springs', {
        location: 'Manikaran',
        image: 'https://upload.wikimedia.org/wikipedia/commons/1/14/Gurdwara_at_Manikarn.jpg',
      }),
    ],
  },
  {
    dayId: 'day-5',
    dayNumber: 5,
    date: '2026-12-16',
    title: 'Kasol to Jibhi',
    vibe: 'travel',
    startLocation: 'Kasol',
    endLocation: 'Jibhi',
    description: 'Scenic drive via the Aut Tunnel into the Tirthan Valley region.',
    hotel: 'Lato The Hut / Chauhans Palace',
    meals: 'Breakfast, Dinner',
    activities: [
      activity('a5-1', 'Aut Tunnel', {
        location: 'En route',
        image: 'https://upload.wikimedia.org/wikipedia/commons/b/b7/Inside_Aut_tunnel.jpg',
      }),
      activity('a5-2', 'Tirthan Valley', {
        location: 'Tirthan Valley',
        image: 'https://upload.wikimedia.org/wikipedia/commons/b/b7/TirthanRiver.jpg',
      }),
    ],
  },
  {
    dayId: 'day-6',
    dayNumber: 6,
    date: '2026-12-17',
    title: 'Jibhi Local Sightseeing',
    vibe: 'waterfall',
    startLocation: 'Jibhi',
    endLocation: 'Jibhi',
    description: 'Waterfalls, viewpoints and an optional high-altitude lake trek.',
    hotel: 'Lato The Hut / Chauhans Palace',
    meals: 'Breakfast, Dinner',
    activities: [
      activity('a6-1', 'Jibhi Waterfall', {
        location: 'Jibhi',
        image: 'https://upload.wikimedia.org/wikipedia/commons/2/25/Jibhi_Waterfall%2C_Jibhi%2C_Himachal_Pradesh.jpg',
      }),
      activity('a6-2', 'Mini Thailand', {
        location: 'Jibhi',
        image: IMG.valley,
        notes: 'No specific photo of this spot could be verified online — showing a generic valley photo instead.',
      }),
      activity('a6-3', 'Jalori Pass', {
        location: 'Jalori Pass',
        image: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Jalori_Pass.jpg',
      }),
      activity('a6-4', 'Optional Serolsar Lake trek', {
        location: 'Serolsar Lake',
        image: 'https://upload.wikimedia.org/wikipedia/commons/f/fd/Serolsar_Lake%2C_Jalori_Pass.jpg',
        optional: true,
      }),
    ],
  },
  {
    dayId: 'day-7',
    dayNumber: 7,
    date: '2026-12-18',
    title: 'Jibhi to Delhi',
    vibe: 'travel',
    startLocation: 'Jibhi',
    endLocation: 'Delhi',
    description: 'Check-out and return journey by private AC vehicle (per voucher) to Delhi.',
    hotel: null,
    meals: 'Breakfast',
    activities: [
      activity('a7-1', 'Check-out', { location: 'Jibhi', image: IMG.valley }),
      activity('a7-2', 'Return journey to Delhi', {
        location: 'Delhi',
        image: IMG.road,
        notes: 'Drop at Delhi airport or railway station.',
      }),
    ],
  },
]
