# TRIPVISER — Project Plan & Working Notes

*Last updated: 2026-11-30 — Phase 2 step 1 (Login) and step 2 (Expenses) shipped; deploy prep done; Owner approval gate + remove-member control added; Owner switched to a fixed hardcoded email instead of "first signup"; fixed a real bug where /login never redirected away after a successful signup/login; added self-serve "Forgot password?", Owner-triggered member password reset, and Owner-only expense delete; added live location sharing on Journey (Phase 3 pulled forward) with an Owner-controlled visibility switch; added a per-member location override, moved Payments to real Firestore data with a dynamic even-split, and added real Announcements; made trip name/dates/member count Firestore-backed instead of in-memory-only; redesigned the login page ("Snowfall Night Camp"); fixed Home/Journey's date-driven "today" logic so it degrades correctly once the trip is over instead of resetting to Day 1; replaced Itinerary's generic, often-duplicated activity photos with real, specific photos of each actual place — Admin is now the one place the Owner manages the whole trip from.*

This is our shared working document — separate from the original spec, which stays
untouched at `Read_Me/trip_management_website_MD.docx`. Here we track decisions,
open questions, and what's actually been built, in plain language.

### Read_Me folder map (start here if you're new to this project, human or AI)

**If you're only going to share one file with another AI to ask a question, share this one** —
it explains the whole project and links out to the rest below for specifics.

- `trip_management_website_MD.docx` — the original spec. Never edited.
- **`PROJECT_PLAN.md` (this file)** — why things are built the way they are, the phase
  order, and a running decisions log.
- `HOW_TO_MAKE_CHANGES.md` — "I want to change X, which file do I open?" — point-wise, one
  section per tab.
- `FIREBASE_SETUP_GUIDE.md` — everything about Phase 2: is Firebase free, how login/sessions
  will work, how local dev talks to the real database, how code vs. data reach GitHub vs.
  Firebase, and the exact console steps to set it up.
- `GITHUB_DEPLOY_GUIDE.md` — how to actually put this on the internet via GitHub Pages:
  public-vs-private tradeoff, the code changes that made it deploy-ready, and the exact
  terminal commands.
- `GIT_AND_VSCODE_GUIDE.md` — the same steps as above, but clicking buttons in VS Code's
  Source Control panel instead of typing terminal commands — written for someone brand new
  to Git/GitHub.

## 1. What TRIPVISER is

A private, mobile-first web app for the group's Himachal Expedition 2026 trip
(12–18 Dec 2026, Delhi → Manali → Solang Valley → Kullu → Manikaran → Kasol →
Jibhi → Jalori Pass → Serolsar Lake → Delhi, 11 travellers). It replaces
scattered WhatsApp messages and spreadsheets with one place for the itinerary,
live journey status, train/transport payments, Splitwise-style shared
expenses, group info, and an owner-only admin view.

## 2. The architecture question: "Can GitHub alone manage this?"

No, and here's why that's not a limitation we need to work around:

- **GitHub** stores your code and, through **GitHub Pages**, can serve static
  files (HTML/CSS/JS) for free. That's it — no server process, no database.
  It's the equivalent of hosting a folder of already-rendered files.
- TRIPVISER needs logins and a live-updating database (who's paid, who owes
  what, where the group currently is). That requires something GitHub itself
  doesn't provide.

### Why Firebase — and why it's free + secure

- **Firebase Authentication** (logins) + **Cloud Firestore** (database), both
  on Firebase's free "Spark" plan — no credit card required, and the free
  limits are far beyond what an 11-person trip will ever use.
- There is still no server you have to write or host. The React app, running
  in the browser, talks to Firebase directly using Firebase's SDK (a JS
  library). This is the "serverless" model — Google runs the server, you just
  call it.
- Security is **not** "hide the database and hope." It's **Firestore Security
  Rules** — a set of rules Firebase itself checks on every single read and
  write, no matter what the browser sends. Think of it as the equivalent of
  checking `current_user.id == resource.owner_id` inside a Flask view — except
  it's enforced by Firebase's servers, not your own code, so it can't be
  bypassed by someone editing the frontend JS.
- Put together: **GitHub (code + static hosting) + Firebase (login +
  database)** gives the spec everything it asks for — free, no server to
  maintain, and secure — without a traditional backend.

## 3. Flask → Firebase, translated

| What you know (Flask) | What you're about to learn (Firebase) |
| --- | --- |
| Your own server process (`app.run()`) | No server — the browser talks to Firebase directly |
| `@login_required` decorator you wrote | Firebase Authentication (Google-run login, called via SDK) |
| A SQL database (tables, rows) | Cloud Firestore — collections of JSON-like documents |
| Permission checks inside a view function | Firestore Security Rules — same idea, enforced by Firebase itself |
| Template re-render after a page reload | A "realtime listener" — the page updates itself the instant data changes |

Hands-on versions of each of these live in [`learning-lab/`](../learning-lab/README.md),
built one at a time, right before the matching real feature — kept completely
separate from the production app in `src/`.

## 4. Build order & phases

**Phase 1 — Visual shell (done, this pass).** Every member-facing screen,
built mobile-first, running entirely on mock data. No Firebase yet. Goal: you
can click through the whole app and approve the look before anything harder
gets built.

**Phase 2 — go-ahead given 2026-11-22.** Set up a real Firebase project, then
wire it in this order (your call, and it's the right one — each step is
testable on its own before the next starts):

1. **Login (Firebase Authentication) — done, 2026-11-22.** Real per-person
   accounts, replacing the "Previewing as Owner/Member" dev switch. Done
   first because every other step needs to know *who* is doing the
   saving/paying/checking-in, and because it immediately lets you test with
   several real traveller accounts at once instead of just the one dev
   preview. Full writeup: §10 below.
2. **Expenses — done, 2026-11-23.** Moved from in-memory mock data to a real
   Firestore `expenses` collection — adding an expense now actually persists
   and syncs live to everyone. `src/lib/splitwise.js`'s calculation logic
   didn't need to change at all. Full writeup: §10 below.
   **Payments — done, 2026-11-24.** Originally held back because the package
   total wasn't split per traveller anywhere, and §5's traveller-count
   question (11 vs 9) was still open. Resolved without waiting on that number
   — see §10.9: the split now follows the real, live roster size instead of
   a hardcoded headcount, so the exact voucher number stopped being a
   blocker.
3. **Itinerary** (and the data it shares with Home's dashboard cards) — mostly
   read-only data, low risk.
4. **Live Journey / GPS** — deliberately last; see Phase 3 below, it's really
   its own phase.

**Deploy prep — done, 2026-11-23.** The code is now ready to host on GitHub
Pages (routing fix, relative asset paths, a one-command deploy script) —
see `GITHUB_DEPLOY_GUIDE.md` / `GIT_AND_VSCODE_GUIDE.md`. Actually creating
the GitHub repo and pushing still needs your hands (your GitHub account,
and Git installed on this machine) — not something that can be done for you
without your own login.

Full step-by-step (is Firebase actually free, how login/sessions work, how
local dev talks to the live database, exact console clicks) is in
[`FIREBASE_SETUP_GUIDE.md`](FIREBASE_SETUP_GUIDE.md) — written so it can be
handed to any AI assistant on its own if you're stuck and I'm not around.

**Phase 3 — the hard/risky part, done last on purpose.** Live GPS sharing and
the planned-vs-actual journey timing, using Firestore's realtime listeners.

**Phase 4 — final polish.** PWA icon/branding pass, offline/empty/error
states, audit logs, guided GitHub repo + Pages deployment, and folding in the
real trip data once the open questions below are answered.

## 5. Open questions from the voucher

The original voucher has a few things that don't fully agree with each other.
None of this blocks Phase 1 (it's all mock data), but Phase 2+ needs real
answers before these numbers go live:

- **Traveller count (resolved 2026-11-24, see §10.9):** voucher mentions both 11 and 9
  adults — rather than guess which is correct, Payments now splits the package total evenly
  across however many approved travellers actually exist at any moment, recomputed
  automatically as people are approved or removed. The literal 11-vs-9 number no longer
  matters to anything the app calculates.
- **Vehicle:** Volvo vs. a 12-seater Tempo Traveller — are these two different
  legs of the journey, or a mismatch in the voucher?
- **Day 1 / Day 2 schedule:** the exact activity split between these two days
  isn't fully clear yet.
- **Financials (resolved 2026-11-24, see §10.9):** package total ₹1,13,500, advance paid
  ₹6,000, balance ₹1,07,500 — now a real, Owner-editable number (`settings/payments` in
  Firestore, via the Admin "Package total" card) split live across active travellers, instead
  of a static package-level total. **One manual step still needed:** the ₹6,000 advance
  already received isn't auto-attributed to anyone — record who actually paid it using
  Admin's "Payment review" list once, the same way you'd record any other real payment.

## 6. What's built right now (Phase 1)

*Note: Login and Expenses have since moved to real Firebase/Firestore data —
the bullets below are updated to match; see §10 for the full writeup of what
changed and why.*

All data is mock (hand-written JS files in `src/data/`, shaped exactly like
the real Firestore documents will be later, so swapping in real data in
Phase 2 is a small change, not a rewrite). Eight screens, all responsive
(mobile bottom nav + "More" sheet, full desktop sidebar):

- **Home** — trip header with a live, second-by-second countdown (animated glow, no digit
  jitter), auto-highlighted "current day," and 4 dashboard cards that are now clickable —
  each one jumps straight to its full page (Starting point → Journey, Day plan → that exact
  day on Itinerary, Group expenses → Expenses, Pending payments → Payments). Trip name,
  dates and member count shown here come from the shared trip settings (see §9) so the
  Owner can change them without touching code.
- **Itinerary** — day-by-day timeline seeded from the spec's real Day 1–7 plan, now themed
  per day: each day carries a "vibe" (travel/temple/snow/river/waterfall) that changes the
  background gradient and adds a subtle ambient animation on whichever day is active.
- **Live Journey** — animated route timeline (planned stops only), now correctly resolving
  *which* stop is "current" from today's actual date (previously this was hardcoded to the
  first stop). Clearly-labelled "GPS tracking arrives later" card, rewritten to describe the
  actual plan — each member's own check-in location clustered along the route — instead of a
  single vehicle feed.
- **Payments** — transport contribution summary, member-wise status, train ticket card, and
  the package total, all now **real Firestore data** (added 2026-11-24, see §10.9): the
  package total and every member's paid/expected amounts live-sync for everyone, split evenly
  across the real active roster.
- **Expenses** — Splitwise-style balances and settlement suggestions, computed by a real
  calculation engine in `src/lib/splitwise.js`, now running on **real Firestore data**: the
  "Add expense" button saves for real and syncs live to everyone signed up, same as Group
  below. Paid-by/participants are picked from the real signed-up roster.
- **Group** — member grid with roles, **live from Firestore** — whoever has actually signed
  up at `/login`, not mock data.
- **Profile** — your own real name/email/role from Firestore, a working Log out button, and
  (added 2026-11-24) your real payment status with a self-serve "I've paid" button, plus your
  real shared-expenses balance.
- **Admin Dashboard** — the Owner's one control panel: trip settings, pending approvals,
  global + per-member location sharing, the package total and payment review queue, real
  stats (collection %, group spend, needs-review count), and announcement composing (all
  added 2026-11-24, see §10.9) — genuinely interactive and, except for Trip Settings, synced
  live to everyone via Firestore, not just this device.

## 7. Getting started — seeing it on your phone

I wasn't able to run terminal commands for you this session (a permission
setting blocked it), so these first steps need to happen on your machine. It's
one-time setup — after this, re-running it later is just step 3.

1. **Check Node.js is installed.** Open a terminal in the project folder
   (`c:\BotShare\OD\Python\trip_management_website`) and run:
   ```
   node -v
   ```
   If that errors instead of printing a version number, install Node.js from
   [nodejs.org](https://nodejs.org) (the "LTS" version) first.

2. **Install the project's dependencies** (one-time — this reads
   `package.json` and downloads React, Tailwind, etc. into a `node_modules`
   folder):
   ```
   npm install
   ```

3. **Start the dev server:**
   ```
   npm run dev
   ```
   Vite will print something like:
   ```
   Local:   http://localhost:5173/
   Network: http://192.168.1.23:5173/
   ```
   The `Network` line is your phone preview — `vite.config.js` is already set
   to expose it (`host: true`), so no extra flags needed.

4. **On your phone**, connect to the **same WiFi** as your computer, then open
   that `Network` URL in a browser. That's the whole trick behind a "local
   network preview": your phone and computer are talking directly to each
   other over WiFi, nothing goes over the internet, and nothing needs to be
   deployed anywhere yet.

5. **Backing this up to GitHub / putting it live** — now its own full guide,
   since this has actually moved from "later" to "today": see
   `GITHUB_DEPLOY_GUIDE.md` (terminal commands) or `GIT_AND_VSCODE_GUIDE.md`
   (VS Code buttons, no terminal needed).

## 8. Known gaps (not urgent, tracked here so they don't get lost)

- The app icon is currently a simple hand-drawn SVG placeholder
  (`public/icons/icon.svg`), not a designed logo — easy to swap later.
- No in-app edit/delete button for a wrong expense yet — fix it directly in
  the Firebase console for now (see `HOW_TO_MAKE_CHANGES.md` → "Expenses").
- ~~Payments still runs on mock data~~ — done 2026-11-24, see §10.9. The old
  `src/data/mockPayments.js`/`mockAnnouncements.js` are dead code now (nothing imports them) —
  flagged for manual deletion since this session's terminal access was blocked (see §10.3's
  note on the same limitation).
- The GitHub repo for this project doesn't exist yet, and Git itself isn't
  installed on this dev machine (confirmed 2026-11-23) — see
  `GITHUB_DEPLOY_GUIDE.md` §3.
- ~~`BrowserRouter` needs a routing fix before GitHub Pages~~ — done
  2026-11-23, switched to `HashRouter` (see §10).
- ~~"Previewing as Owner/Member" switcher~~ — removed, replaced by real
  login 2026-11-22 (see §10).
- ~~ProfilePage showing your own role~~ — no longer a concern: Profile is
  now your own real, private account page (not a shared dev preview), so
  there's no Super-Admin-identity leak to worry about (§9.1 was always about
  what *other* members see in Group, not your own Profile).

## 9. 2026-11-22 decisions — section isolation, reusability, Super Admin controls

This section records the architecture decisions made in response to the request to: keep
each of the 8 tabs separately built and easy to hand off, make the whole site reusable for a
future trip, and give the Owner ("Super Admin") real control from the UI instead of code
edits.

### 9.1 Super Admin visibility — decided

Two questions, both answered by you directly (not a default I picked):

- **Does the Owner's own account show up in the Group list looking just like everyone
  else?** Yes — appears as a normal member, no "Owner" badge visible to anyone browsing the
  Group tab. Regular members see every traveller as equal; only the Owner's own device shows
  the Admin tab at all (today, that's driven by the "Previewing as" switch; in Phase 2 it'll
  be driven by their real logged-in account).
- **Does the Owner get a separate "Super Admin mode" to flip into?** Not a visible mode
  switch — the Admin tab itself *is* that elevated access, already gated by `isOwner` in
  `src/context/SessionContext.jsx`. There's nothing else to build for "hidden" — the owner
  account simply has one extra tab nobody else can see.

### 9.2 Location sharing — decided

Asked once, answered the same way both times it came up: **automatic background capture**,
not a visible per-member opt-in toggle. When Phase 3 (live GPS) is built, each member's
location is captured automatically as they use the app — logging in, opening the Journey
tab, etc. — with no "share my location?" switch shown to them. Noted here so this doesn't
get re-asked in a future session.

### 9.3 Reusability — the `TripConfigContext` pattern

Every trip-specific fact (name, dates, member count, route stops, package amounts) now lives
in one object, `tripConfig`, defined in `src/context/TripConfigContext.jsx` and seeded from
`src/data/mockTrip.js`. Home, Journey, Group, Payments and the nav header all read it live;
the Admin "Trip settings" form is the only place that writes to it.

This is what makes "reuse this site for a different trip later" a data change, not a code
change — concrete walkthrough (using your own Ville Parle → Andheri example) is in
[`HOW_TO_MAKE_CHANGES.md`](HOW_TO_MAKE_CHANGES.md#reusing-this-whole-site-for-a-different-trip).

### 9.4 "Build it like Microservices" — what that actually became

Real backend microservices (separate servers and databases per feature, talking over a
network) would be serious overkill for an 11-person trip site — more cost, more moving parts,
nothing gained. What you described wanting — *"if any one of them gets down, the rest don't
get impacted"* and *"build these sections independently"* — is fully achievable on the
frontend with two much simpler pieces, both now in place:

1. **Independent code per section.** Each tab already only reads its own page file,
   component folder and data file (see the "Quick map" table in
   [`HOW_TO_MAKE_CHANGES.md`](HOW_TO_MAKE_CHANGES.md)) — Expenses code never reaches into
   Payments' files or vice versa.
2. **Per-route error isolation.** `src/App.jsx` now wraps every single tab in its own
   `src/components/ErrorBoundary.jsx`. If a bug crashes one tab, that tab shows a small "this
   section hit a snag" card — the nav bar and every other tab keep working normally. This is
   the literal "one goes down, the rest don't" behaviour, just implemented the way a
   single-page frontend app actually achieves it.

### 9.5 Where to actually make changes

[`Read_Me/HOW_TO_MAKE_CHANGES.md`](HOW_TO_MAKE_CHANGES.md) is now the one file to open for
"I want to change X, which file do I edit?" — point-wise, one subsection per tab. Every
`src/data/*.js` file (and the logic files) also carries a short `EDIT HERE` (or `LOGIC FILE`)
comment at the top pointing back to it, so the file itself and this guide stay in sync even
if you open the code directly instead of the guide first. Keep both updated together as
sections change.

## 10. 2026-11-22 to 2026-11-23 decisions — Login, Expenses, deploy prep

### 10.1 Login — the dual-roster bridge

Rather than migrate Login *and* Payments/Expenses/Group/Profile all at once (risky, hard to
test incrementally), real accounts were wired in while deliberately leaving Payments/Expenses
on the old mock roster for one more step:

- **Two member systems existed side by side, on purpose:** `src/data/mockMembers.js`
  (`u1`..`u11`) kept powering Payments/Expenses unchanged; a new real system — Firebase Auth
  + a Firestore `members` collection keyed by real login `uid`s, via
  `src/context/AuthContext.jsx` — powers Login, Group, Profile, and the nav. This is the same
  "each section stays independent" principle from §9.4, applied to a migration in progress,
  not just to finished code.
- **Owner-bootstrap:** the first person to ever sign up automatically becomes `role: 'owner'`
  — checked via a one-time Firestore read performed right after sign-up succeeds (not from a
  pre-login listener, which would race and make every signup look like "no owner yet").
  Everyone after that defaults to `role: 'member'`.
- **Security rules** (`firestore.rules`) scope only to `members/{uid}`: anyone logged in can
  read the whole roster (needed for Group), but can only create/edit their *own* document.
  Publishing this makes Firestore deny everything else by default — each new real collection
  needs its own added rule block (Expenses' is in 10.2).
  **Accepted risk:** nothing stops someone from editing their own `role` field to `'owner'`
  via the Firebase SDK directly — no field-level validation was added. Low-stakes for an
  11-person friend trip; revisit with stricter rules if this ever isn't true.
- **Bug caught and fixed before it shipped:** `src/components/group/MemberCard.jsx` still had
  a `ROLE_CONFIG.owner` entry (Crown icon + "Owner" label) left over from Phase 1 mock data.
  Harmless while nobody was really an Owner — but a real Owner now exists, and §9.1 already
  decided the Owner should look like a normal member in the Group list. Removed.
- **Profile honesty principle:** `src/pages/ProfilePage.jsx` shows an honest "not linked yet"
  message for payment/expense numbers instead of fabricating balance data for a real account
  that has no real financial link yet. Same principle applied again for Payments in §4.

### 10.2 Expenses — migrated to real Firestore

- New `expenses` Firestore collection, one document per expense, written by
  `src/lib/useExpenses.js` (a small hook, not a Context — nothing outside the Expenses page
  needs this data). `src/lib/splitwise.js`'s balance/settlement maths needed **zero changes**
  — it already just operates on whatever expense list and member-id list it's handed.
- `AddExpenseModal`, `ExpenseCard`, `BalanceSummaryCard`, `SettlementSuggestions` all switched
  from reading `mockMembers.js` to reading the real roster via `useAuth()` — same "paid by /
  split between" UI as before, just keyed by real `uid`s instead of `u1`..`u11`.
  `mockExpenses.js`'s `expenses` array is no longer read by the app at all (kept only as a
  reference example of the shape); `expenseCategories` in that same file is still live.
- Security rule added for `expenses`: any logged-in traveller can read all of it and create a
  new one stamped with their own `uid` as `createdBy`; update/delete are both denied for now
  since no edit/delete button exists in the app yet (matches "don't write rules for features
  that don't exist," same spirit as §9's YAGNI-flavored decisions elsewhere).
- **Payments was deliberately not migrated alongside Expenses**, even though they were
  originally grouped as one Phase 2 step. Reason: Payments' numbers would need a real
  "expected amount per traveller," and §5 already records that the real package-total split
  is an open question you haven't confirmed yet. Inventing a number now to make Payments
  "real" would quietly pre-empt that decision. Expenses has no such landmine — expenses are
  ad-hoc (dinner, fuel, shopping), never tied to the fixed package total — so it moved ahead
  on its own.

### 10.3 Deploy prep — ready to host, not hosted yet

- `src/main.jsx`: `BrowserRouter` → `HashRouter` (GitHub Pages has no server-side rewrites, so
  a path-based route 404s on direct load/refresh; a `#`-based route always resolves to the
  same `index.html`).
- `vite.config.js`: added `base: './'` so built assets use relative paths, since the live
  site will sit at a GitHub Pages sub-path, not a bare domain.
- `package.json`: added `predeploy`/`deploy` scripts (`gh-pages -d dist`) so publishing a new
  build is one command (`npm run deploy`) once the GitHub repo exists.
- **Public repo, deliberately:** free GitHub Pages requires a public repo. The real tradeoff
  (a stranger with the URL could reach the login/signup screen and sign themselves up) is
  written out in full in `GITHUB_DEPLOY_GUIDE.md` §1 — accepted as the same category of
  low-stakes risk as 10.1's role-self-promotion note, not a default picked without
  mentioning it.
- **Confirmed this session: Git is not installed on this machine, and my own terminal access
  was fully blocked for the whole session** (a permission-mode setting, confirmed
  non-retryable) — so the actual `git init`/GitHub-repo/push steps could not be run on your
  behalf. `GITHUB_DEPLOY_GUIDE.md` (terminal) and `GIT_AND_VSCODE_GUIDE.md` (VS Code buttons)
  both exist so you can do this either way.

### 10.4 Owner approval gate + remove-member control — 2026-11-23

Requested so (a) sample/test sign-ups during setup don't permanently eat one of the 11 real
seats, and (b) once the site is public (see 10.3's public-repo note), a stranger who finds the
URL can't actually get into the app just by signing up — every login now needs your sign-off.

- **Sign-up no longer means "in."** `src/context/AuthContext.jsx`'s `signUp` still makes the
  very first person to ever sign up the Owner (`role: 'owner', active: true`, unchanged from
  10.1) — that should be you, signing up first with the email/password you want to use as
  Owner. Everyone who signs up after that is created with `active: false` ("pending") instead
  of `true`. `src/App.jsx`'s `RequireAuth` now shows a new screen
  (`src/components/layout/AccessPendingScreen.jsx`) instead of any real page until you approve
  them — they cannot reach Home, Itinerary, Group, anything, just a "waiting for approval"
  message with a log-out button.
- **You approve/reject from Admin.** The Admin dashboard (Owner-only) gained a "Pending
  approvals" card showing each pending signup's name, email, and signup time. Approve flips
  their `active` field to `true` (`approveMember` in `AuthContext.jsx`) and they're in
  immediately — no re-login needed, the app updates live. Reject deletes their Firestore
  profile outright (`removeMember`) — same action used below for removing an already-active
  member.
- **Remove an active member (e.g. a test account) to free their seat.** The Group page now has
  a small remove button on every member's card except your own (Owner-only, via `onRemove` on
  `MemberCard.jsx`). It deletes their Firestore profile the same way Reject does — confirmed
  with a `window.confirm` first.
- **Group and Expenses now only show approved people.** Both switched from the raw `members`
  list to a new `activeMembers` (`members.filter(m => m.active)`) from `AuthContext` — pending
  signups don't clutter the traveller grid or the "paid by"/"split between" pickers for
  everyone else. Only you, on Admin, see the pending ones (you need to, to approve them).
- **This is enforced in `firestore.rules`, not just hidden in the UI — that's the actual
  "secure" part.** A regular member can still edit their own profile document (e.g. nothing
  currently lets them, but the rule allows it for future fields), but the rules now explicitly
  block them from changing their own `active` or `role` fields — only a request coming from
  your (the Owner's) own logged-in account passes, checked via a `get()` lookup inside the rule
  itself (`isOwner()`). Without this, anyone could open their browser's dev console and call
  Firestore directly to flip their own `active` to `true` — the UI gate alone would be
  security theatre. Delete is now `allow delete: if isOwner()` for the same reason — only you
  can remove someone, even by calling Firestore directly.
- **Known limitation, can't be fixed from inside this app:** removing someone's Firestore
  profile frees their seat and locks them out of the app (they land on
  `AccessPendingScreen` with `reason="removed"`), but it does **not** delete their actual
  Firebase *login* (their email/password credential). The Firebase client SDK can only ever
  delete the currently-signed-in user's own account — there's no way for your code, running in
  your browser, to delete someone else's login. So if you want an email fully free for reuse,
  or want to be certain a removed test account can never log in again (even if it would just
  see the "removed" screen), do one manual step: Firebase console → **Authentication** tab →
  find that row → delete. One click, but it's manual — there's no backend here to script it
  from (same "no server, just Firebase direct from the browser" architecture as everything
  else — see §2).
- **Separately-accepted, narrower risk — unchanged in kind from 10.1's self-promotion note,
  not newly introduced:** someone who bypasses the UI entirely and calls the Firestore SDK
  directly from a browser console, at the exact moment before *anyone* has ever signed up,
  could theoretically race to create the very first `members` doc with `role: 'owner'` before
  you do. This was deliberately **not** closed — doing it properly needs an always-present
  Firestore "lock" document plus atomic batched writes plus retry handling in `signUp`, which
  is disproportionate effort for an 11-person trip where you sign up locally, as Owner, before
  this is ever public. Noted here so it's a documented, conscious tradeoff rather than a gap
  nobody decided on. **Superseded by §10.5 below — this risk is now actually closed, not just
  accepted,** once it turned out there was a better reason to fix it than this risk alone.

### 10.5 Owner is now a fixed email, not "whoever signs up first" — 2026-11-24

What changed, and why: while setting this up, you signed up with a first test email, then
logging back in with the same email/password said "wrong" — most likely a small mismatch
between what was typed at signup vs. login (easy to do with a password field, since you can't
see what you typed), though it's also possible that account simply wasn't the one you expected
it to be (see "first signup becomes Owner" below — if someone/something else had already
claimed Owner, your account would have been created as a normal pending Member instead, which
*looks* identical to a login problem from the outside: you can log in fine, you just land on
the "waiting for approval" screen instead of the app). Either way, you then deleted things from
Firebase while troubleshooting, and asked for something more solid: **one pre-decided email
address that is always the Owner, set in code, not dependent on who signs up when.**

- **New mechanic.** `src/context/AuthContext.jsx` now has an `OWNER_EMAIL` constant
  (`vijaymishra2205@gmail.com`). `signUp()` no longer asks "does an owner already exist yet"
  (which required an extra Firestore read, and was the actual source of the race this section
  used to flag as accepted-but-open) — it just checks "is this email the one true Owner
  email." Sign up with that exact email → Owner, auto-approved. Sign up with any other email →
  pending Member, same as before.
  **The password is never part of this.** Only the email is hardcoded anywhere — passwords are
  never stored in this app's code or files at all; Firebase Auth owns password storage
  entirely, the same way it already did before this change. Whatever password you type into
  the sign-up form for that email simply *becomes* the Owner's password, nothing more to set up.
- **This is enforced in `firestore.rules`, which is the part that actually matters.** The
  `isOwner()` helper no longer does a Firestore lookup at all — it reads
  `request.auth.token.email` straight off the caller's own verified Firebase Auth token, which
  can't be forged by editing frontend JS or calling Firestore directly from devtools. The
  `create` rule on `members/{uid}` now actively checks that whoever is creating a doc can only
  set `role:'owner', active:true` if their token's email matches, and must set
  `role:'member', active:false` otherwise — so a tampered client can no longer self-promote by
  racing to sign up first. **This fully closes the bootstrap race noted in §10.4** — it's not
  an accepted risk anymore, it's just not possible, regardless of signup order.
- **Two-file rule:** because `firestore.rules` is a separate language Firestore evaluates
  server-side, it can't import the `OWNER_EMAIL` constant from the JS file. The same email is
  typed literally in both `src/context/AuthContext.jsx` and the `isOwner()` function near the
  top of `firestore.rules`. **If the Owner's email ever changes, both must be updated, and
  `firestore.rules` must be republished in the Firebase console** — updating only one half
  silently breaks things (JS would think one person is Owner while the database enforces a
  different one).
- **Cleanup needed from the earlier test signup:** the old `vj@gmail.com` attempt may have left
  a leftover entry in Firebase — check both the **Authentication** tab and the Firestore
  **members** collection in the console and delete anything from that test before relying on
  the real rollout, so it doesn't show up as a phantom traveller on Group later.

### 10.6 Real bug found: `/login` never redirected away once you were actually signed in — 2026-11-24

While testing 10.5, signing up (and later logging in) appeared to do "nothing" — no error, no
redirect, just the same form sitting there — even though Firebase console confirmed the Owner
account and Firestore profile really had been created. Root cause: `src/App.jsx` only ever
redirects *into* `/login` when you're logged out (`RequireAuth`'s `!firebaseUser` check); there
was nothing redirecting *away from* `/login` once you became authenticated. Since signing up
or logging in doesn't change the URL by itself, a fully successful attempt looked identical to
a silently-failed one — you'd just keep looking at the login form either way.

- **Fix:** `src/pages/LoginPage.jsx` now checks `firebaseUser` from `useAuth()` itself —
  if you're already signed in (e.g. the instant after a successful signup/login, or Firebase
  remembering a session from before), it immediately hands off via `<Navigate to="/" replace />`
  instead of rendering the form. `App.jsx`'s existing `RequireAuth` then takes it from there
  (home, or the pending/removed screen) — `LoginPage` doesn't duplicate that logic.
- **Also added while in there:** a show/hide icon on the password field (easy to mistype or
  have a browser silently autofill a different password than you think, with no way to check);
  and unmapped Firebase errors now show their raw code (e.g. `auth/xyz`) instead of a bare
  "something went wrong," so a future one-off failure is self-diagnosable from the screen
  itself, not just Chrome DevTools' console.
- The two real `400`s you saw on `signInWithPassword` in the console (as opposed to the
  "nothing happens" symptom) were a genuine wrong email/password combo on those specific
  attempts — most likely typed differently than the original signup, or a browser-suggested
  password you didn't notice get used. That part wasn't a code bug; the show/hide toggle above
  is the mitigation for it going forward.

### 10.7 Password changes, member-level fixes, and the fake-email question — 2026-11-24

Four related questions came up in one go once login was finally working: how to change the
Owner's password, whether the app accepts junk signups, whether the Owner can fix a member's
mistake, and whether the Owner can reset someone else's password.

- **Changing (or recovering) any password, including the Owner's:** nobody — not the Owner,
  not even someone editing the code — can set a Firebase Auth password directly. Firebase
  never hands the password itself to any code, ever (see §5/§6 of
  `FIREBASE_SETUP_GUIDE.md`); the only real mechanism is `sendPasswordResetEmail(auth, email)`,
  which emails that address a link that lets *them* pick a new one. Added a **"Forgot
  password?"** link under the password field in Log in mode on `LoginPage.jsx` — type the
  email, tap it, follow the email. This is self-serve for literally anyone, Owner included; no
  Firebase console step needed anymore for a forgotten password.
- **Owner resetting a *member's* password:** same underlying call, triggered by the Owner
  instead of the member themselves. Added a small key icon next to the existing remove button
  on every other member's card in `GroupPage.jsx`/`MemberCard.jsx` (Owner-only, never on the
  Owner's own card — same gating pattern as remove). It sends that member a reset email; the
  Owner still can't see or choose their new password, same limitation as above — this button
  just saves the member from having to find the "Forgot password?" link themselves.
- **Does signup accept a fake/random email?** Yes, structurally — `createUserWithEmailAndPassword`
  only validates that an email is *shaped* like one (`x@y.tld`); Firebase has no way to know if
  `y.tld` exists or whether whoever typed it actually controls that inbox. **Decided not to
  restrict signup to Gmail-only**, for two reasons: (1) it would incorrectly block real
  travellers using an Outlook/work/other real address, and (2) it wouldn't actually stop
  anyone determined to misuse it — typing a syntactically-valid-but-fake address is just as
  easy whether or not it ends in `@gmail.com`. The control that actually matters is already
  built and already does the real job: **every signup, from any address, lands pending and
  invisible/powerless until the Owner reviews the name + email and approves it** (§10.4). A
  junk signup just sits pending, or gets rejected with the same one-click Reject already on
  Admin's "Pending approvals" card — no extra email validation needed.
- **Owner fixing a member's wrongly-entered expense:** built. Every expense card now shows a
  small delete icon, **Owner-only**, bottom-right. `src/lib/useExpenses.js` gained
  `deleteExpense(expenseId)`; `firestore.rules`' `expenses` match block changed from
  `allow update, delete: if false` to `allow delete: if isOwner()` (update stays `false` — see
  below). There's deliberately no in-place *edit* — the fix for a wrong amount/wrong person is
  delete (Owner) + re-add (whoever it actually belongs to), which reuses the existing "Add"
  flow instead of needing a whole new edit form for a small, infrequent correction. Can revisit
  if delete-and-redo turns out to be annoying in practice.

All four are enforced the same two-layer way as every other Owner-only action in this app: a
button that's only rendered for the Owner in the UI, *and* a matching `firestore.rules` check
that would refuse the write even if someone bypassed the UI — see §10.4 for why the rules copy,
not the UI, is what actually matters for security.

### 10.8 Live location sharing on Journey — Phase 3 pulled forward, 2026-11-24

User asked: when anyone logs in, their location should be captured automatically, and shown on
Journey so travellers can see each other's last known spot on a map. This was already Phase 3
(live GPS) — the hardest, riskiest part, deliberately saved for last (see the phase order near
the top of this doc) — pulled forward ahead of Itinerary moving to Firestore, because the user
asked for it now.

Two design questions, resolved with the user before building anything:

- **Who can see whom, by default?** Starts **off** for every regular member — nobody sees
  anyone. The Owner flips a switch on **Admin** ("Live location sharing") to turn it on for
  everyone, and can flip it back off any time. The **Owner can always see everyone's
  location, regardless of that switch** — their one standing advantage here, same spirit as
  the existing Owner-only controls (approve/remove members, reset a password, delete an
  expense). Important: this is a *visibility* decision, separate from the *capture* mechanism
  — automatic background capture, with no "share my location?" toggle ever shown to a member,
  was already locked in earlier (see `tripverse-super-admin-decisions` memory) and was not
  revisited here.
- **What does the map look like?** A real interactive map with a pin per member, not just
  badges on the existing route timeline — via `react-leaflet` + free OpenStreetMap tiles (no
  Google account, API key, or billing involved).

**What was built:**

- Two new Firestore collections: `locations/{uid}` (one doc per member — `{ lat, lng,
  updatedAt }`, overwritten in place, no history) and a single `settings/app` doc
  (`{ locationSharingEnabled: boolean }`, missing/false = off). New `firestore.rules` blocks
  for both — a member can only ever write their *own* location doc; reading the whole
  `locations` collection requires either being the Owner, or `settings/app`'s switch being on.
  Only the Owner can write `settings/app` at all.
- `src/lib/useLocationSharing.js` (new **LOGIC FILE**): a standalone `captureLocationForUser(uid)`
  (one-shot `navigator.geolocation.getCurrentPosition`, writes straight to `locations/{uid}`,
  silently does nothing on denial/unsupported browsers — this has to stay invisible, same as
  the original capture decision) plus a `useLocationSharing()` hook exposing the live
  `sharingEnabled` switch, the derived `canSeeEveryone` (`isOwner || sharingEnabled`), the live
  `locations` list (only subscribed once `canSeeEveryone` is true, to avoid a doomed
  subscription before sharing is on), and an Owner-only `setSharingEnabled(enabled)`.
- `src/components/layout/LocationCapture.jsx` (new, renders nothing): mounted once in
  `App.jsx` inside `RequireAuth`, alongside `AppShell` — fires one capture per login, for
  every page, not just Journey.
- `src/components/journey/LiveLocationMap.jsx` (new): the actual map. Custom `DivIcon` markers
  (gradient circle + initials, matching `Avatar.jsx`'s look) instead of Leaflet's default
  marker image — sidesteps a known Leaflet+Vite bundling issue with the default marker PNGs,
  and looks native to the app. Map bounds auto-fit to whichever pins exist (capped at zoom 14
  so a single pin doesn't zoom in to street level).
- `JourneyPage.jsx`: the old static "Live GPS tracking" placeholder card is now real — Owner or
  a member with sharing on sees `<LiveLocationMap/>`; everyone else sees a short "ask the
  Owner" placeholder instead. Also fires its own capture-on-open, for a fresher pin right when
  someone's actually looking (redundant with `LocationCapture`'s login-time capture, but
  harmless — it just overwrites the same doc).
- `AdminPage.jsx`: new `LocationSharingCard` — current on/off state plus one button to flip it,
  same pattern as the existing `PendingApprovalsCard`/`TripSettingsCard`.
- `package.json`: added `leaflet` and `react-leaflet` (the `^4.2.1` line specifically, since it
  supports React 18 — this project is on React 18.3.1). Needs one `npm install` to actually
  pull them in.

**One real gotcha, flagged up front rather than discovered the hard way:** browser geolocation
only works over **HTTPS or `localhost`**. `npm run dev` is fine either way, and the eventual
GitHub Pages deployment is HTTPS too — but testing by sharing a dev machine's plain
`http://192.168.x.x:5173` LAN URL with someone else's phone (as `FIREBASE_SETUP_GUIDE.md`
suggests for early multi-device testing) will likely have their browser silently **block**
location on that address. Not a bug — expected, until the site is actually deployed.

Enforced the same two-layer way as every other Owner-only control in this app (UI button +
matching `firestore.rules` check) — see §10.4 for why the rules copy is what actually matters
for security.

### 10.9 Admin becomes the real control panel: real Payments, per-member location override, Announcements — 2026-11-24

While dev-testing 10.8's live-location feature, you found several things on Admin that didn't
do what you expected: the location switch was all-or-nothing with no way to override one
person; "Needs review," "Transport collection," and "Group spend" were confusing because
they'd quietly stayed mock/illustrative numbers (Payments was deliberately held back — see
§5/§10.1); there was no way to actually post an announcement, just a static count; and the
underlying ask was for Admin to genuinely be the one place you manage the whole trip from, not
just a dashboard of numbers.

**Two design questions, resolved with you before building anything:**

- **Location override:** keep the existing global on/off switch as the default, and add a
  per-member override on top of it, rather than replacing the switch.
- **The package split:** rather than finally picking between the voucher's "11" and "9"
  travellers, split one Owner-set package total evenly across however many **active members
  actually exist right now** — the same real roster Group/Admin already grow and shrink via
  approve/remove. This closes §5's traveller-count question by making the exact number stop
  mattering: the split recalculates on its own the moment someone is approved or removed, so
  there's never a stale headcount to keep in sync by hand.

**What was built:**

- **Real Payments**, replacing `mockPayments.js` entirely: a new `settings/payments` doc
  (`{ packageTotalPaise }`, Owner-editable from Admin's "Package total" card) and a new
  `payments/{uid}` collection (one doc per member with any progress —
  `{ amountPaidPaise, status, updatedAt }`). `src/lib/usePayments.js` (new **LOGIC FILE**)
  computes each active member's expected share by reusing `equalSplit()` from
  `src/lib/splitwise.js` (now exported — previously a private helper only `computeShares()`
  could reach), the exact same remainder-safe splitting maths Expenses already uses. No new
  splitting logic had to be invented.
- **A small addition of my own, flagged clearly since you didn't explicitly ask for it:** a
  self-serve "I've paid my share" button on Profile, which reports a member's own payment as
  `under_verification` — this is the only way that status (and therefore a non-zero "Needs
  review" count) ever becomes real, since otherwise you'd just mark everyone "paid" directly
  and that in-between state would never exist. Easy to remove if you'd rather only ever set
  every member's status yourself from Admin.
- **Per-member location override:** one new optional field, `locationOverride: true | false |
  null`, right on the existing `members/{uid}` document (not a new collection) —
  absent/`null` follows the global switch, `true` forces that person visible, `false` forces
  them hidden. Admin's new "Per-member location override" list is a dropdown per active
  traveller: Follow switch / Force on / Force off.
- **Real Announcements**, replacing `mockAnnouncements.js`: a new `announcements/{id}`
  collection (`{ title, message, createdBy, createdAt }`), wired up by
  `src/lib/useAnnouncements.js` (new **LOGIC FILE**) the same live-list way `useExpenses.js`
  already works. Admin's "Announcements" card gained a real compose form (title + message +
  Post) and the real posted list, each with a delete icon.
- **`firestore.rules`** gained three new match blocks (`payments/{uid}`, `settings/payments`,
  `announcements/{id}`) and two existing ones changed: `members/{uid}`'s update rule now also
  protects `locationOverride` from being self-edited by anyone but the Owner, and
  `locations/{uid}`'s read rule became override-aware (readable if you're the Owner, *or* your
  own override is `true`, *or* your override isn't `false` and the global switch is on).
  A member can only ever self-report their own payment into `under_verification` — never
  straight to `paid`, and never someone else's doc — only the Owner's review can actually
  confirm one. All enforced server-side, same two-layer pattern as every other Owner-only
  control in this app (see §10.4).
- **One real implementation wrinkle worth recording:** once the `locations` read rule started
  varying per-document (a per-member override makes the result different for different
  `uid`s), a single non-owner `collection(db, 'locations')` listener stopped being usable —
  Firestore refuses a collection-wide `list` query unless the rule's result is provably
  uniform across every document for that reader, and an override breaks that uniformity. The
  Owner's own read stays exactly as cheap as before (`isOwner()` alone is uniformly true for
  them no matter what anyone's override is), but `useLocationSharing.js` now opens one direct
  `onSnapshot(doc(...))` per active member for non-owners instead — a single-document read has
  no such uniformity requirement, so this is the correct way to let Firestore decide
  visibility per person. A listener for someone not currently visible just silently gets
  nothing back; that's expected, not an error to chase.
- **Admin, Payments, Profile and Home** all now read from the same real hooks
  (`useExpenses()`, `usePayments()`, `useAnnouncements()`) instead of a mix of live data and
  leftover mock imports — this was also a correctness fix: Admin's "Group spend" stat had
  quietly still been reading old mock expenses instead of the real Firestore ones Expenses
  already used, so it could disagree with Expenses' own total. It can't anymore, since both
  pages now read the exact same hook.
- `src/data/mockTrip.js` lost its `packageTotalPaise`/`advanceReceivedPaise` fields (moved to
  `settings/payments` above, since they're genuinely load-bearing now, not cosmetic).
  `mockPayments.js` and `mockAnnouncements.js` are fully dead code — nothing imports either
  one anymore — but couldn't be deleted this session (terminal access blocked, same
  limitation noted in §10.3); delete both files by hand whenever convenient.

**Two manual steps you still need to do:**

1. **Publish the updated `firestore.rules`** in the Firebase console — same one-time step
   every Firestore change in this project has needed (Build → Firestore Database → Rules →
   paste → Publish). Nothing above works for anyone but you until this is done.
2. **Attribute the already-received ₹6,000 advance to whoever actually paid it**, once Payments
   is live — it isn't auto-assigned to anyone, since the app has no way to know who paid it in
   real life. Do this once from Admin's "Payment review" list, the same way you'd record any
   other real payment.

### 10.10 Renamed TRIPVERSE → TRIPVISER — 2026-11-24

Pure rebrand — no behavior, data, or URLs changed. Updated every place the old name appeared
as user-visible text or doc prose: `src/pages/LoginPage.jsx` (login screen wordmark),
`src/components/layout/AppShell.jsx` (sidebar + mobile header wordmark, two lines), `index.html`
(tab title + meta description), `public/manifest.webmanifest` (`name`/`short_name`, used if
someone adds the site to their home screen), `package.json` (`"name"` field, internal only),
and this file's + `HOW_TO_MAKE_CHANGES.md`'s own titles. Added a new "Site name / branding"
section to `HOW_TO_MAKE_CHANGES.md` listing all of the above in one place, so a future rename
doesn't need re-discovering every file by hand (or re-grepping the whole repo).

**Deliberately left untouched:** the GitHub repo name and the live URL
(`nova-vm.github.io/trip_management_website/`) — renaming either would break the link already
shared with and bookmarked by the group, for zero benefit. Also every `tripverse-f6240`
mention in `FIREBASE_SETUP_GUIDE.md` — that's the real, fixed Firebase project ID, assigned
once at creation; it has nothing to do with the display name and can't be casually renamed
without recreating the whole backend (not something anyone asked for). The deploy-mechanics
guides (`GITHUB_DEPLOY_GUIDE.md`, `GIT_AND_VSCODE_GUIDE.md`) also weren't touched — their
mentions of the old name are just prose describing the deploy process, not something that
needs to track the brand 1:1.

### 10.11 Multi-request payments with proof, one-time submission, password change, map overlap fix — 2026-11-29

- **Payments is no longer a single package total.** The Owner can now post any number of
  separate payment requests from Admin (e.g. "Hotel advance", then later "Bus fare"), each
  with its own title, optional note, and amount — split evenly across however many active
  members exist right now, same remainder-safe `equalSplit()` math as before. Replaces
  `settings/payments` + the flat `payments/{uid}` collection (§10.9) with a `paymentRequests`
  collection, each holding its own `responses/{uid}` and `proofs/{uid}` subcollections. See
  `src/lib/usePayments.js`.
- **A member can submit proof exactly once per request.** Marking a request paid now also asks
  for a short comment (200 characters max) and a photo/screenshot — but only the first time.
  `firestore.rules` grants a member `create` on their own `responses/{uid}` and `proofs/{uid}`
  docs but never `update`, so there's no self-edit button to remove — the one-shot rule is
  enforced server-side, not just by hiding a button. The only way to redo a submission is the
  Owner deleting it (the new "Reset" button on Admin's Payment review list), which wipes both
  docs and puts that member back to blank.
- **Status is public, proof is private.** Splitting each member's data into two separate
  documents (`responses/{uid}` for status+amount, `proofs/{uid}` for comment+photo) is what
  makes this possible — Firestore can't expose some fields of one document publicly and
  others privately, only whole documents. Everyone can see who's paid on Payments/Home/Admin;
  only the Owner and that one member can ever read their comment or photo.
- **No Firebase Storage — photos are compressed and embedded directly in Firestore.** Google
  now requires the paid Blaze plan for Storage even at free-tier-sized usage, so a photo never
  leaves the Spark free tier: `src/lib/compressImage.js` resizes it to at most 1000px and
  re-encodes as JPEG client-side (retrying once at a lower quality if needed), capped at
  ~700KB as a base64 data URL — comfortably under Firestore's 1MiB-per-document limit once
  stored alongside the comment. `firestore.rules` double-checks both size limits
  (`comment.size() <= 200`, `photoDataUrl.size() <= 700000`) server-side too.
- **The Owner can still mark someone paid directly**, with no self-report or proof at all (paid
  in cash outside the app) — `markPaidDirectly()`, the same capability the old
  `setMemberPayment()` had, just moved onto the new per-request model.
- **Password is now changeable from Profile**, not just via the "forgot password" email link.
  `AuthContext.jsx`'s new `changePassword()` re-authenticates with the current password first
  (Firebase requires a freshly-verified session before it'll accept a new one), then calls
  Firebase's `updatePassword()`. The login **email** stays out of scope on purpose — it's
  hardcoded as `OWNER_EMAIL` in two places (`AuthContext.jsx` and `firestore.rules`'s `isOwner()`,
  see §10.5) and changing it without republishing rules would lock the Owner out of Admin; that
  stays the existing rare, manual, two-file process documented in `HOW_TO_MAKE_CHANGES.md`.
- **Fixed a mobile layout bug:** opening the bottom-nav "More" sheet after interacting with the
  Journey page's live map could show the map rendering on top of it. Leaflet's own zoom/
  attribution controls default to a high internal z-index (~1000) with no stacking context of
  their own to contain them; adding Tailwind's `isolate` class to the map's wrapper div in
  `src/components/journey/LiveLocationMap.jsx` boxes Leaflet's z-index in locally, so it can
  never climb above the app's own fixed-position nav/sheets. One class, no layout changes
  anywhere else.

**Deliberately left untouched:** the Expenses/Splitwise feature (`useExpenses.js`,
`splitwise.js`'s balance/settlement math) — this was a request about the Payments feature
specifically, not the shared-expense tracker; the two remain unrelated. Also not built this
round: in-app changing of the Owner's login *email* (see above) — deleting a whole misposted
payment request was added in §10.12 below.

**One manual step you still need to do:** publish the updated `firestore.rules` in the Firebase
console (Build → Firestore Database → Rules → paste → Publish) — none of the new Payments
behavior works for anyone but you until this is done, same as every other rules change in this
project.

### 10.12 Delete a whole payment request, fix Admin button lag, Login page redesign — 2026-11-29

- **A payment request can now be deleted entirely**, not just reset per-member. `AddPaymentRequestCard`
  on Admin shows a small trash icon next to each request (same visual pattern as the
  Announcements delete button); confirming calls the new `deletePaymentRequest()` in
  `src/lib/usePayments.js`. Firestore never auto-deletes subcollections when a parent document
  is removed, so this function first `getDocs()`s every doc under that request's `responses`
  and `proofs` subcollections, then deletes all of them plus the request itself in one
  `writeBatch` — nothing orphaned is left behind. No `firestore.rules` change was needed: the
  Owner already had `delete` on all three levels (the request, every `responses/{uid}`, every
  `proofs/{uid}`) from §10.11, since cascade-deleting is just the Owner deleting documents they
  already had permission to delete individually. This is intentionally a separate action from
  "Reset" (which only clears one member's own submission within a request that stays posted) —
  kept as two distinctly-labelled buttons so the Owner can't confuse "remove this request for
  everyone" with "let this one person redo their submission".
- **Fixed perceived lag on Approve / Mark paid / Reset.** Root cause: `AdminPage.jsx`'s handlers
  for these three fired their Firestore write but never returned the promise, and
  `PaymentReviewRow` had no busy/disabled state on any of the three buttons — so tapping one
  gave zero visual feedback until the write round-tripped and the `collectionGroup('responses')`
  listener echoed back, which read as unresponsive on a slower connection (and risked a second
  tap mid-write). Fixed by returning the promise from each handler and adding a shared
  `runAction()` busy flag in `PaymentReviewRow` that disables the tapped button and relabels it
  ("Approving…" / "Marking…" / "Resetting…") until the write finishes — the same pattern every
  other async button in this app (Add, Post, Change password) already used.
- **Login page redesign — Himachal "mountain dusk" look.** Purely visual; no auth logic changed.
  `src/pages/LoginPage.jsx` now sits in front of a layered backdrop built entirely from existing
  Tailwind tokens and inline SVG (no images, no new dependencies, nothing that can link-rot): a
  navy-to-mountain-blue vertical gradient, a low-opacity `sunrise` glow near the bottom
  suggesting dawn/dusk light on the horizon, a handful of pulsing star dots in the upper third,
  and three stacked SVG mountain-ridge silhouettes (lightest/smallest in back, darkest/tallest
  flush to the bottom in front) for depth. The header and form card sit above all of it in a
  `relative z-10` layer, the card background is now a translucent `bg-navy-800/90` with
  `backdrop-blur-sm` so the gradient shows through faintly, and both fade/slide in on load via
  `framer-motion` (already a dependency, already used elsewhere). Every field, button, the
  login/signup toggle, show/hide password, "Forgot password?", and error/reset messaging work
  exactly as before.

### 10.13 Trip settings (name/dates/member count) is now Firestore-backed — 2026-11-30

- **Root cause of "changing the trip name doesn't work":** `TripConfigContext.jsx` held
  `tripConfig` in a bare `useState`, seeded once from `src/data/mockTrip.js`, with no
  persistence at all — not Firestore, not even `localStorage`. Saving from Admin's "Trip
  settings" form updated that in-memory state (so it looked like it worked, on that one page,
  in that one tab), but a page refresh wiped it back to `mockTrip.js`'s hardcoded values, and
  no other member's device ever saw the change — exactly the file's own long-standing "Phase 1
  placeholder, Phase 2 is Firestore-backed" comment.
- **Fix:** `tripConfig` now lives in a new `settings/trip` Firestore document — a sibling of
  the existing `settings/app` document, reusing its exact permission shape
  (`allow read: if request.auth != null; allow write: if isOwner();`) added to
  `firestore.rules`. `TripConfigContext.jsx` now mirrors the same live-listener pattern as
  every other data hook in this app (`useLocationSharing`, `usePayments`, ...): an
  `onSnapshot(doc(db,'settings','trip'))` listener gated on being logged in, merged on top of
  `mockTrip.js`'s object (which is now only the seed/offline fallback — still used in full
  until the Owner has ever saved, and still supplying any field the Admin form doesn't expose,
  like `destinations`/`coverImage`). `updateTripConfig()` is now `setDoc(..., {merge:true})`
  instead of a synchronous state update, so Admin's save button got the same busy-state
  treatment as §10.12's payment buttons (disables + relabels "Saving…" while the write is in
  flight, shows an inline error if it fails).
- **Provider order swap required:** `TripConfigContext` needs `useAuth()` to know whether
  it's safe to read `settings/trip` yet, so `src/App.jsx` now mounts `<AuthProvider>` around
  `<TripConfigProvider>` (previously the other way around) — a pure reordering with no other
  behavior change, since nothing in `AuthContext.jsx` itself reads `tripConfig`.
  `TripConfigProvider` (and everything under it, i.e. the whole routed app) still has access
  to both contexts exactly as before.
- **Deliberately out of scope:** the pre-login `LoginPage.jsx` subtitle ("Himachal Expedition
  2026") stays a static string, not wired to `tripConfig`. It was never connected to begin
  with, and `settings/trip`'s read rule requires `request.auth != null` like every other
  collection in this app — wiring it up would mean either leaving it unreadable pre-login (no
  visible benefit) or deliberately loosening that rule to allow unauthenticated reads, which
  would also expose `settings/app`'s `locationSharingEnabled` publicly. Not done without
  flagging it first.
- **Requires a `firestore.rules` republish** in the Firebase console (new `settings/trip`
  match block) before the live site can actually save a Trip settings change — without it,
  the save fails with a permission error and shows the inline "make sure the latest
  firestore.rules has been published" message.

### 10.14 Login page redesign, round 2 — "Snowfall Night Camp" — 2026-11-30

- Three standalone, throwaway HTML previews were built in `design-previews/login/` (gitignored,
  never part of the app) so the look could be compared before touching real code: Aurora Peaks,
  Golden Hour Himalaya, and Snowfall Night Camp. The user picked Snowfall Night Camp.
- `src/pages/LoginPage.jsx`'s backdrop was replaced end-to-end with the chosen look: a
  night-sky gradient, a glowing moon, an 18-star sky, the same three stacked mountain-ridge
  `<svg><polygon>` layers (retinted near-black for night), a 40-triangle pine tree line along
  the bottom, and 24 falling snowflakes, plus an amber-tinted glass card (border/glow/toggle
  pill/submit button all retinted from the old blue "mountain" tones to warm "sunrise" tones —
  a blurred amber glow sits behind the card like campfire light). `tailwind.config.js` gained
  one new color token (`sunrise-600`, a deeper amber for the button gradient) and one new
  `snowfall` keyframes/animation pair (Tailwind has no built-in version of that).
  **Purely visual — no auth logic changed.** Every state variable, handler
  (`handleSubmit`/`handleForgotPassword`), and the `ERROR_MESSAGES` map are untouched from the
  previous "mountain dusk" version.
  Stars and snowflakes are fixed arrays (`STARS`/`SNOWFLAKES`), not `Math.random()` at render
  time, for the same reason as the original `STARS` array: this component re-renders on every
  keystroke, and randomizing on every render would make stars/snow visibly jump around while
  typing.
- **Easy to retheme again:** every color comes from the `navy`/`mountain`/`sunrise` tokens in
  `tailwind.config.js`, so swapping the mood later is mostly "change the hex values in one
  place" rather than hunting through the JSX. The sky/moon/ridge/pine/snow layer is still 100%
  Tailwind + inline SVG, no images, so a future retheme can't introduce a broken image link.
- **Mobile:** every decorative element is sized in `%` or viewport units (moon/card get a
  slightly larger fixed size past the `sm:` breakpoint, everything else is already
  percentage/viewport-based), matching how the previous version already behaved on phones —
  this is a mobile-first app, so nothing here uses a fixed desktop pixel layout that would
  break or overflow on a small screen.

### 10.15 Verified (and fixed) the date-driven "today" logic ahead of the real trip dates — 2026-11-30

The Owner asked for this to be checked now, since nobody will be re-testing it live once the
real trip dates (12–18 Dec 2026) arrive. Checked by calling the actual `dateTime.js` functions
with a simulated `now` for a date in each itinerary day (never by changing the system clock),
comparing the result against what each page should show. Two real bugs found and fixed; one
area checked and confirmed already correct:

- **Itinerary page's "Today" ring/badge — confirmed correct, no changes needed.**
  `ItineraryPage.jsx`'s `activeDayNumber` comes from `getActiveDayNumber()`, which matches
  today's calendar date (in `Asia/Kolkata`, regardless of the visiting device's own timezone)
  against each day's `date` field in `mockItinerary.js`. Those 7 dates (2026-12-12 through
  2026-12-18) exactly match `mockTrip.js`'s `startDate`/`endDate`, so the sunrise-colored ring,
  the gradient/vibe backdrop, and the "Today · {vibe}" badge on `DayCard.jsx` will correctly
  land on the right day with no further changes.
- **Bug fixed — Journey's route circles skipped same-day side trips.**
  `JourneyPage.jsx`'s `destinationIndexForDay()` used to key off each day's *end* location
  only. That's fine for travel days, but days with a there-and-back side trip (Day 3: Manali →
  Solang Valley → Manali; Day 6: Jibhi → Jalori Pass → Serolsar Lake → Jibhi) end back where
  they started, so Solang Valley and Jalori Pass/Serolsar Lake would never get their own
  "current" (amber) circle — they'd silently jump straight from gray to green the next day.
  Fixed by also checking every activity's `location` for that day and taking the furthest match
  in the route, so each stop gets its own highlighted moment on the day it's actually visited.
- **Bug fixed — Journey (and Home) looked like the trip had never started, once it was over.**
  `getActiveDayNumber()` only matches a day while today's date falls inside the trip — once the
  last day (2026-12-18) passes, it correctly returns nothing. But both `JourneyPage.jsx` and
  `HomePage.jsx` treated "nothing" as "before the trip", not "after it" — so once everyone's
  home, Journey would show every stop back to gray/upcoming (identical to the pre-trip view),
  and Home's "Current destination" / "Today's plan" cards would revert to Day 1 / Manali
  forever. Fixed by giving both pages a real third branch for `getTripPhase(...) === 'after'`:
  Journey now passes `destinations.length` as `currentIndex` (every stop, including the last,
  shows completed — see the updated comment in `RouteTimeline.jsx`), and Home falls back to the
  *last* itinerary day instead of the first, with labels that say "Trip ended at" / "Trip
  completed" instead of implying it's still in progress.
- Verified with a throwaway Node script (`node` directly on `dateTime.js` +
  `mockItinerary.js` + `mockTrip.js`, which have no React/Firebase imports) looping over one
  sample timestamp per trip day plus the day before and several days after, printing the
  resulting phase/day/route-circle state for each — not committed, deleted after use.

### 10.16 Itinerary activity photos now match the real place — 2026-11-30

The Owner flagged that several Itinerary photos didn't match the activity's name. Root cause:
`mockItinerary.js` only ever had 6 generic stock photos (`IMG.road/temple/valley/river/
waterfall/pass`), reused across all ~24 activities — so different-named spots on the same day
showed the literally identical picture (e.g. Day 2's Hadimba Devi Temple and Ghatotkacha Temple
both showed the same generic temple stock photo; Day 6's Jalori Pass and the Serolsar Lake trek
both showed the same generic pass photo).

Fixed by sourcing a real, specific photo of the actual named place for every genuine
sightseeing stop, mostly from Wikimedia Commons (reusable, openly-licensed, and the file
names/captions themselves confirm what's depicted — the most reliable way to avoid picking
another mismatched photo). Each now passes its own `image:` URL directly instead of pointing
back at a shared `IMG.*` entry; see the note above the `IMG` object in `mockItinerary.js` for
the convention going forward. Changed: Hadimba Devi Temple, Clubhouse (Manali), Vashisht Hot
Springs, Solang Valley, Solang's optional adventure activities (now a paragliding photo),
Vaishno Devi Temple (Kullu), Manikaran Gurudwara & Hot Springs, Aut Tunnel, Tirthan Valley,
Jibhi Waterfall, Jalori Pass, and the Serolsar Lake trek.

Four stops have no verifiable specific photo online (all genuinely tiny/hyper-local spots with
no real web presence found after an actual search, not a shortcut) and still use a generic
fallback — each flagged with its own `notes` field so this reads honestly in the app, not as a
silent mismatch: **Ghatotkacha Temple** (generic temple photo), **Devlok Manali** and **Mini
Thailand** (generic valley photo each), and **Pashmina showrooms** (a real photo of the Kullu
bazaar/market area, since no photo of a specific showroom could be verified). Every fallback
was checked to make sure it doesn't duplicate another *different*-named activity's photo on the
same day.

### 10.17 Fixed: Admin's combined payment total looked like it was merging separate requests — 2026-12-02

You reported that adding a second payment request (e.g. a "30% advance" request, then a
different, unrelated amount afterwards) looked like it caused a "miscalculation" — as if the
two requests weren't staying separate.

**Root cause, confirmed before any code changed:** each payment request was always stored and
split completely independently — `usePayments.js` computes `equalSplit()` fresh per request
from only that request's own `amountPaise`, with no shared state a second request could leak
into. The actual bug was a **display** issue: the card directly above the "Add payment request"
form (titled "Transport collection", a leftover label from §10.9's single-package-total era,
before multiple requests existed) silently **adds every request's amount together** into one
running total. The moment a second, unrelated request was posted, that one number jumped to
reflect both combined — reading exactly like the new entry had merged with the old one, even
though neither request's own stored amount or per-person split ever changed. The equivalent
card on the member-facing Payments page already avoided this confusion by clearly labelling
itself "All requests combined" and only showing it when there's more than one request — Admin's
version never got the same treatment when §10.11 introduced multiple requests.

**Fix:** each request row in Admin's "Add payment request" card now shows its own total *and*
its own per-person share directly (e.g. "₹6,000 · ₹545.45 each"), so every section is visibly
standalone without needing to cross-reference anything else. The combined card above it is
renamed to **"All requests combined"** with an explicit one-line explanation that it's a grand
total, not a per-request figure — matching the wording already used on the Payments page. No
data model or `firestore.rules` changes were needed; this was purely `src/pages/AdminPage.jsx`
(`PaymentRequestRow` and the renamed card).

**Standing requirement, recorded here so future payment/expense features don't regress this:**
every "section" the Owner adds under this pattern — one title/note/amount entry, split equally
across whoever's currently active — must stay fully standalone. Adding a new section must never
change the displayed number of an existing one; any combined/aggregate figure shown alongside
them must be explicitly labelled as a combined total, never presented as if it were one
section's own number.

### 10.18 Delete-request button fixed; "all requests combined" removed everywhere — 2026-12-02

Same session as §10.17, continued after you tested live. Two follow-ups:

- **Delete button did nothing:** `handleDeletePaymentRequest`'s `.catch()` wasn't returning/
  rethrowing, and `PaymentRequestRow`'s own `handleDelete` wasn't defensively checking it got a
  real promise back before calling `.finally()` on it — between the two, a failed delete could
  silently drop instead of surfacing the existing "could not delete" alert. Both tightened up.
- **You said even a clearly-labelled combined total was confusing** — not just mislabelled, you
  don't want one at all. Removed the "All requests combined" card from Admin entirely (the
  §10.17 relabel), *and* removed the equivalent card from the member-facing Payments page
  (`PaymentSummaryCard` with `title="All requests combined"`, previously shown there whenever
  there were 2+ requests). **Net effect: no page in the app sums payment requests together
  anymore** — every number shown anywhere is one request's own total or one request's own
  per-person share, full stop. If a future request ever asks for an overall collection-progress
  view again, that's a deliberate new ask, not a revert of this one.

### 10.19 Photo proof made optional on payment submissions — 2026-12-03

Marking "I've paid my share" (Profile) required both a comment **and** a photo/screenshot
since §10.11. You asked for the photo to become optional — a comment alone should be enough to
submit.

**Changed in three places, all three needed or the old two layers below would still reject a
comment-only submission:**
- `src/pages/ProfilePage.jsx` (`MyPaymentRequestCard`): `handleSubmit` no longer requires
  `photoDataUrl`, only `comment`; always sends `photoDataUrl: photoDataUrl ?? null` so the field
  is explicitly `null` rather than ever `undefined` (Firestore's SDK rejects `undefined` field
  values outright). File-input label now reads "optional".
- **`firestore.rules`'s `proofs/{uid}` create rule** — this is the one that would have silently
  blocked every comment-only submission even with the UI changed: it unconditionally ran
  `request.resource.data.photoDataUrl.size() <= 700000`, and calling `.size()` on a `null` (or
  absent) field errors out rules evaluation, which Firestore treats as a denied write. Now reads
  `request.resource.data.get('photoDataUrl', null) == null || …size() <= 700000` — the `== null`
  check comes first so it short-circuits before `.size()` ever runs on a null value (Firestore
  rules do short-circuit `||`/`&&`, same precedent as the `.get(key, default)` pattern already
  used elsewhere in this file for possibly-missing fields). **This rules change must be
  re-published in the Firebase console before a photo-less submission will actually work live**
  — same standing requirement as every other `firestore.rules` edit in this project.
- Admin's "Payment review" expanded proof view (`PaymentReviewRow`) now shows "No photo attached
  — comment only." instead of silently showing nothing, so the Owner doesn't mistake a
  deliberately-skipped photo for a loading glitch.

No change to the one-shot submission rule itself (still comment+optional-photo exactly once,
Owner Reset is still the only way to redo one) and no change to `usePayments.js` — it already
just forwarded whatever `photoDataUrl` it was given.

### 10.20 Owner can enter a comment/photo on a member's behalf; submit errors now show the real reason — 2026-12-03

Two follow-ups from testing §10.19 live:

- **Diagnosing a failed submission required the browser's dev console, which isn't available on
  a phone.** Every "could not do X" alert across Admin/Profile has always swallowed the actual
  Firebase error and shown a generic "make sure firestore.rules has been published" message.
  That's fine for the common case, but when it's something else, there was no way to tell what
  from a phone. Fixed just for the member's own proof submission (`ProfilePage.jsx`) and the new
  on-behalf one below, since those are the two currently in play — the alert now includes
  `error.code`/`error.message` in parentheses, same precedent `ChangePasswordCard` already set
  in this same file. The other alerts across the app are unchanged; revisit the same way if one
  of them ever needs diagnosing from a phone too.
- **New: the Owner can type in a member's comment/photo for them**, for when a member sent proof
  some other way (WhatsApp, in person) instead of using the app. Admin → "Payment review" → a
  still-`pending` row → **Enter for them**, right next to **Mark paid**. Same comment+optional-
  photo shape as a member's own submission, written by `submitPaymentOnBehalf()` in
  `usePayments.js` — one atomic batch, same as `submitPaymentResponse`. Goes straight to `'paid'`
  (skips `'under_verification'`) since the Owner is the one entering it — there's no one left to
  review it against. This needed a `firestore.rules` change too: the `proofs/{uid}` `create` rule
  only allowed `request.auth.uid == uid` (the member themselves); now reads
  `(request.auth.uid == uid || isOwner())` so the Owner can write a proof doc for any member,
  same precedent the `responses/{uid}` create rule already used. **This rules change also needs
  publishing in the Firebase console** before "Enter for them" will work live.

### 10.21 Fixed: "Enter for them" failed with permission-denied on a member who'd been tested with before — 2026-12-03

The error-detail fix in §10.20 immediately paid off: trying "Enter for them" on a member who'd
already been used for earlier testing (in this project's many rounds of trying the payment
flow) came back `permission-denied` instead of succeeding.

**Root cause:** that member already had a leftover `proofs/{uid}` document sitting in
Firestore from earlier testing, even though their `responses/{uid}` doc was gone (e.g. from an
older code path, or a manual cleanup, before everything moved to the current atomic-batch
writes). Their status read as "pending" (computed from the missing `responses` doc), so
"Enter for them" showed up like normal — but writing the proof was actually an **update** on
that pre-existing document, not a create, and `proofs/{uid}` denied every update unconditionally,
with no exception for the Owner. The batch is atomic, so the whole submission failed.

**Fix:** `proofs/{uid}`'s `allow update` is now `if isOwner()` (was `if false`), with the same
comment-length/photo-size checks as `create`. A member still has no update path of their own —
only `create` — so this doesn't weaken anyone's one-shot submission guarantee; it just lets the
Owner overwrite a stray/already-existing proof instead of being permanently blocked by one.
**This rules change needs publishing in the Firebase console too** — same file as §10.20, so
one republish covers both.

If a plain member's own "I've paid my share" submission (not "Enter for them") ever hits this
same `permission-denied` after republishing, it means that member has the same kind of leftover
proof doc blocking their own `create` — and `create` has no Owner-only fallback the way `update`
now does, by design (a member must never be able to just overwrite their own old proof). The fix
there is Reset-then-resubmit, except Reset itself is driven by `status`, which reads "pending" in
exactly this broken state — so Reset won't show either. For now the only way out of that specific
corner is deleting the stray `proofs/{uid}` document by hand in the Firebase console (Firestore
Database → Data tab → `paymentRequests/{requestId}/proofs/{uid}` → delete). No member has actually
hit this yet; if one does, it's worth adding a real fix (e.g. a "Reset" that keys off whether a
proof/response document exists at all, not just off `status`) rather than another manual cleanup.

### 10.22 Fixed: "Mark paid" and "Enter for them" looked like they did nothing — 2026-12-03

Right after §10.21's fix, the Owner's own profile submission worked — but "Mark paid" and
"Enter for them" both appeared to do nothing when used on a different member: no status change,
and critically, no error popup either, unlike every other failure so far this session.

**Root cause:** both of these reported failures the same way everything else does — a
`window.alert(...)` with the error detail. But by this point in testing, several other alerts had
already popped up earlier in the same page load (§10.20/§10.21's permission-denied messages).
Chrome (and other browsers) silently suppress *every further* `alert()`/`confirm()` on a page once
a few have shown back-to-back in one load — there's a real checkbox for this ("Prevent this page
from creating additional dialogs") that's easy to tap by accident on a phone. Once that's tripped,
nothing short of reloading the page brings alerts back — so a genuine `permission-denied` (or any
other error) was very likely still happening underneath, just invisibly.

**Fix:** "Mark paid" and "Enter for them" no longer use `window.alert()` at all. Both now show
their error as plain text right under the button in Admin's Payment review row — same inline-text
pattern already used for "A comment is required" on the on-behalf form. Text on the page can't be
silently suppressed by the browser the way a popup dialog can, so this is more reliable than just
adding the error code to one more alert. Approve/Reset/the other Admin actions still use
`window.alert()` and weren't touched — they weren't reported broken, and spreading this change to
every button in the file wasn't needed for this fix.

No firestore.rules change this time — purely a frontend fix in `src/pages/AdminPage.jsx`
(`handleMarkPaidDirectly`/`handleSubmitOnBehalf` no longer catch-and-alert; `PaymentReviewRow` gained
its own `handleMarkPaid` and a `markPaidError`/`onBehalfError` inline message instead). If an error
ever shows up inline now, the `(permission-denied)`-style code in parentheses is the same signal
§10.20 added — it almost always means firestore.rules needs republishing in the Firebase console,
or (per §10.21) a stray leftover proof/response document for that specific member.

### 10.23 Security: closed a real gap where an unapproved sign-up could read everyone's data — 2026-12-06

Asked for a security pass ahead of the real trip (live 2026-12-12): "make sure our website is
secure... any other user can['t] check any other user's detail." A dedicated audit (read-only,
no code changes) went through every collection's rules against every place they're read from the
app, plus how `isOwner()` and the Owner-only UI gates are enforced. Five checks came back clean
(see below) — but it also turned up one real, exploitable gap that wasn't one of the five.

**The gap:** sign-up is fully self-serve (any email, no invite code) and a brand-new account's
`members/{uid}` doc is created with `active: false`. The *only* thing that stopped that account
from using the app was `App.jsx`'s `RequireAuth`: `if (!profile.active && !isOwner) return
<AccessPendingScreen reason="pending" />`. That's a React component — it blocks rendering, nothing
else. **No read rule anywhere in firestore.rules checked `active`** — `members`, `expenses`,
`paymentRequests` (and its `responses` subcollection), `announcements`, `settings/app`, and
`settings/trip` all just required `request.auth != null`. So anyone — including a total stranger
who'd just signed up and never been approved — could open devtools on the still-logged-in page (or
just call the Firestore SDK directly from the browser console) and read the full member roster
(names + emails), every expense, every payment request's amounts/status, all announcements, and
trip settings, without the Owner ever approving them. `proofs/{uid}` and `locations/{uid}` were
**not** affected — those already check identity/ownership independently of `active`.

**Fix:** added an `isActiveMember()` helper to firestore.rules —
`get(.../members/$(request.auth.uid)).data.get('active', false) == true` — and changed every read
rule above from "any logged-in user" to "the Owner, or a member whose own doc says `active: true`".
`members/{uid}`'s read rule is the one exception that needed a third clause: everyone (pending or
not) can still always read their *own* doc (`request.auth.uid == uid`), so a pending account's own
client still finds out it's pending — it just can't read anyone else's doc or list the whole
roster anymore. No write/create rule changed — this was a read-exposure problem, not a
who-can-edit-what problem, and the existing create/update/delete checks were already fine.

**Why this doesn't break the app for everyone already on the trip:** every real page that reads
these collections (Group, Expenses, Payments, Admin, Journey's sharing toggle, the trip-settings
banner) only ever renders *after* `RequireAuth` has already let someone through — meaning they're
either the Owner or already `active: true`. `isActiveMember()` is true for exactly that same
population, so none of today's actual approved travellers see any change. Verified `npm run build`
still compiles clean after the change.

**One related item looked at and deliberately left alone:** `members/{uid}.email` and
`.locationOverride` are still technically readable by any *active* member (not just the Owner) via
a direct SDK call, because the Group roster is intentionally group-readable for everyone. The UI
never shows either field to anyone but the Owner or the member themself, so this is a
defense-in-depth gap, not an exposed-in-practice one — fixing it properly means splitting member
docs into a public-safe shape and an Owner-only private one, which is a bigger structural change
with more risk of breaking the roster this close to the trip. Flagging it here rather than
touching it now.

**This rules change needs publishing in the Firebase console** (Firestore Database → Rules tab →
paste → Publish) before it does anything — same as every firestore.rules change in this project.

### 10.24 Location accuracy made "very very very accurate" ahead of the live trip — 2026-12-06

Asked to make sure live location tracking is as accurate as possible before the trip goes live on
2026-12-12 (mountain terrain — Manali/Kasol/Jibhi — with sparse cell coverage). A dedicated audit
found five real gaps in `src/lib/useLocationSharing.js` and friends, all now fixed:

1. **No periodic refresh, at all.** A pin was only ever as fresh as the last login or the last time
   someone happened to open the Journey tab — on a multi-day trip that's easily hours stale.
   `LocationCapture.jsx` (mounted once for every logged-in, approved member) now also re-captures
   every 3 minutes via `setInterval`, plus immediately whenever the tab/app comes back to the
   foreground (`visibilitychange`) — covers the common "phone was locked in a pocket" case without
   waiting for the next tick. Deliberately timed polling, not `watchPosition` — browsers already
   pause `setInterval` while the tab is backgrounded, so this doesn't cost battery while the app
   isn't even open, and doesn't hold GPS hardware on continuously either.
2. **`enableHighAccuracy` was `false`.** This was asking for the cheap, low-power network/WiFi-based
   fix, which can be off by hundreds of metres to kilometres with the sparse cell towers this trip
   will actually be in. Now `true`. `timeout` went from 10s to 15s alongside it, since a real GPS
   lock legitimately takes longer than a network-based guess — without that, the accuracy fix would
   have just traded "wrong" fixes for "timed-out" ones. `maximumAge` dropped from 60s to 20s so the
   new periodic refresh above actually pulls a fresh fix each time instead of replaying a minute-old
   cached one.
3. **GPS accuracy radius was never captured or shown.** `captureLocationForUser` now also stores
   `position.coords.accuracy` (metres) on the `locations/{uid}` doc, and `LiveLocationMap.jsx`'s
   popup now shows "accurate to within N m" under "last seen" — so "this pin" never implies more
   precision than the fix actually had. Absent/`null` on any pin captured before this change;
   handled as simply not shown, not an error.
   *and* 5. **Every geolocation failure was silently swallowed** (`() => {}` as the error callback)
   — permission-denied, timeout, no-signal all vanished with zero feedback, anywhere. 
   `captureLocationForUser` now takes an optional `onError`, always `console.warn`s the failure
   either way, and `JourneyPage.jsx` (the one screen where someone would actually go looking) wires
   it up to show "Couldn't update your own location just now — location permission is denied for
   this site / timed out getting a GPS fix / couldn't get a GPS fix right now" right under the map.
   `LocationCapture.jsx`'s background captures stay silent-by-default on purpose — nobody wants a
   popup every 3 minutes for an ordinary "no signal indoors" miss.
4. **Staleness was only visible if you tapped a pin.** `LiveLocationMap.jsx` now also greys out
   (50% opacity) any pin whose `updatedAt` is more than 15 minutes old, so an old pin doesn't read
   as "this is where they are right now" at a glance, on top of the exact "last seen X ago" text
   already in its popup.

No firestore.rules change — this was entirely capture/display logic in
`src/lib/useLocationSharing.js`, `src/components/layout/LocationCapture.jsx`,
`src/pages/JourneyPage.jsx`, and `src/components/journey/LiveLocationMap.jsx`. Verified
`npm run build` compiles clean.
