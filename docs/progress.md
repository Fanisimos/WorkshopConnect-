# Progress checklist

Status key: ✅ done and verified · 🟡 built, verification pending · ⬜ not started
Evidence refers to [testing.md](testing.md).

## Core MVP

| Requirement | Status | Evidence |
|---|---|---|
| **A. Auth:** register, login, logout, sessions, protected routes | ✅ | live smoke (real session cookies on Netlify); login form driven in Chrome; developer used it on a phone |
| **A. Roles:** server-side role checks, RLS, no self-promotion, admin provisioning | ✅ | `test:db`, live smoke |
| **B. Workshops:** create (draft/publish), edit, status lifecycle, delete drafts; student browse + details | ✅ | developer created and published workshops on Netlify; `test:e2e` (form validation, publish, draft delete, complete) |
| **C. QR attendance:** per-workshop QR (SVG + PNG), mobile check-in, auth first, duplicates rejected, organiser list | ✅ | `test:db`; developer's real-phone test on Netlify; live smoke for invalid codes |
| **D. Feedback:** 1–5 + comment (attendees only); organiser average, distribution, comments | ✅ | `test:db`, unit tests, `test:e2e` |
| **E. Resource requests:** create, track status, organiser manage (pending → in progress → fulfilled), links/notes | ✅ | `test:db`, unit tests, `test:e2e` |

## Differentiators

| Feature | Status | Evidence |
|---|---|---|
| Learning Pulse (retrospective before, now, support topic), labelled as self-reported | ✅ | `test:db`, unit tests, `test:e2e` |
| Organiser insights: response count, average before / now / change, learning needs by topic, outstanding requests | ✅ | `tests/unit/insights.test.ts`, `test:e2e` |
| Close the loop: share a resource for a topic and fulfil matching open requests in one step | ✅ | `test:e2e` |
| Student: resources for topics they asked about; engagement history | ✅ | `test:e2e` |
| Organisers hide off-topic comments (from the real-user trial) | ✅ | `test:db`, `test:e2e` on Netlify (2026-12-01) |
| Password reset (from the student Q&A) | 🟡 | pages and errors covered by `test:e2e` on Netlify; a real reset email not yet tried |
| Workshop contact email; optional support email in the footer (from the student Q&A) | ✅ / 🟡 | contact email: `test:db`, `test:e2e`; support email shows only once `NEXT_PUBLIC_SUPPORT_EMAIL` is set (not set yet) |

## Additions for the Bright Ideas final (approved 2026-12-02)

The developer felt the MVP looked too simple for the competition. These four were chosen because each supports the demo, the "who pays" answer, or reliability, without cluttering the student side.

| # | Addition | Why | Status |
|---|---|---|---|
| 1 | Live check-in counter on the projected QR page (count plus first name and initial of each new arrival) | Judges scan and watch themselves appear; shows the product works in the room | ✅ built 2026-12-02; `test:e2e` checks the count and name update without a reload (localhost) |
| 2 | Impact report for the paying department: all of an organiser's workshops on one printable page, plus CSV export | Gives the buyer (careers / skills team) evidence to justify the cost | ✅ built 2026-12-02 at `/organiser/report`: reach, engagement, follow-up, top needs, per-workshop table; period filter; prints to 2 A4 pages; CSV export with formula-injection protection. Unit tests + `test:e2e` (localhost) |
| 3 | Topic trends across workshops, with "Plan a follow-up workshop" pre-filled with the topic; students who asked about it see it on their dashboard | The "nurture" idea at its strongest: the data suggests what to run next | ✅ built 2026-12-02: dashboard Learning needs shows how many workshops each topic came up in, with **Plan follow-up** (pre-filled form); students see matching upcoming workshops under "Workshops on topics you asked about". Unit tests + `test:e2e` (localhost) |
| 4 | Password reset by 6-digit email code instead of a link | Kingston Outlook's Safe Links used up one-time reset links (a student was locked out on 2026-12-01); a code can't be consumed by a link scanner and works on any device | ⬜ needs custom SMTP (developer) |
| 5 | Request organiser access: a student (e.g. staff who signed up normally) sends a reason; an admin approves in the SQL editor | Safer than asking "student or organiser?" at sign-up, which would let anyone pose as staff | ✅ built 2026-12-02; 14 new database checks (115 total); migration applied to the live database 2026-12-02 |
| 6 | In-app QR scanner (**Scan QR code** on the student dashboard and in the menu) | The phone's camera app can open a different browser where the student isn't logged in; scanning inside the app keeps their session, so check-in needs no second login | ✅ built 2026-12-02; only our own check-in links are followed (unit tests); `test:e2e` scans a real QR code through Chrome's fake camera and checks the student in (localhost) |

## Deliverables

| Deliverable | Status |
|---|---|
| Source code on GitHub | ✅ |
| SQL migrations, schema, ERD | ✅ [database.md](database.md) |
| Architecture diagram | ✅ [architecture.md](architecture.md) |
| Testing evidence | ✅ [testing.md](testing.md) |
| README with setup, `.env.example`, deployment | ✅ |
| Known limitations | ✅ [limitations.md](limitations.md) |
| Decision log | ✅ [decisions.md](decisions.md) |
| Demo script | ✅ [demo-script.md](demo-script.md) |
| AI-assistance record | ✅ [ai-log.md](ai-log.md) |

## Outstanding issues

| # | Issue | Impact | Plan |
|---|---|---|---|
| 1 | ~~Test organiser not promoted~~ | resolved 2026-11-10 | developer ran `promote_to_organiser` |
| 2 | University Wi-Fi blocks direct Postgres connections | `db:push`/`db:types` need another network | use hotspot; the app itself works (HTTPS) |
| 3 | Supabase CLI v2.84 hangs without the DB password | none: `scripts/with-db-password.sh` prompts for it | optional CLI upgrade |
| 4 | Project lives in iCloud-synced Desktop; iCloud created duplicate `* 2.ts` files in `.next/` | broke type-check once | move project out of Desktop (developer's decision) |
| 5 | Netlify `NEXT_PUBLIC_SITE_URL` was localhost | QR pointed to localhost | developer to set it; app now falls back to Netlify's own URL |
| 7 | Supabase only allows editing email templates with custom SMTP | reset link works only in the browser that requested it | accepted for the pilot; see limitations |
| 8 | Free-tier Supabase pauses after inactivity | login fails until restored (now shows a clear "can't reach the login service" message) | restore in the dashboard; `.github/workflows/keep-supabase-awake.yml` makes a database request twice a week (needs two repository secrets) |
| 6 | Test runs leave "[E2E test]" / "[Smoke test]" workshops | demo clutter | `scripts/cleanup-test-data.sql` before demos |
