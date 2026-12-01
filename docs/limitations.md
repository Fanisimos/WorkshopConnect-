# Known limitations

Honest limits of the MVP, and what a production version would need.

## Attendance

- **A QR code proves possession of the link, not physical presence.** The code is static per workshop and can be shared (e.g. photographed and sent to a friend), who could then check in while logged in during the check-in window. Mitigations would be rotating codes, a short-lived token shown on screen, or an organiser-side confirmation; none are implemented.
- **Opening a check-in link while logged in checks you in immediately** (no confirmation tap). This was a deliberate trade-off for speed; see decision 16.
- Check-in window is fixed: 30 minutes before start to 60 minutes after end. It is not configurable per workshop.

## Learning Pulse

- **"Before" confidence is rated retrospectively**, after the workshop, so it is subject to recall bias. It is not equivalent to a pre-workshop measurement.
- **Confidence change is self-reported and subjective.** It is not evidence of learning and must not be presented as such.
- Small numbers of responses make averages unreliable; the UI shows the response count next to every average.

## Accounts and roles

- **Organisers are promoted manually** by an admin in the Supabase SQL editor (`promote_to_organiser`). Roadmap: university single sign-on (staff groups → organiser role), an invite flow, or an admin screen.
- **One role per account.** Someone who is both a student and an organiser needs two accounts.
- **Email ownership is not verified**: email confirmation is turned off for demos because Supabase's built-in email is heavily rate-limited. Production would use a proper email provider and turn confirmation on.
- Any email address can register; there is no restriction to a university domain.
- Password reset emails come from Supabase's built-in email service, which sends only a few emails per hour per project. Fine for a pilot; production would use a proper email provider. The pilot uses Supabase's default email template, so the reset link works only in the browser where it was requested; opened elsewhere, the app says the link has expired and offers a new one. Changing the template (see README) removes that limit, but Supabase requires custom SMTP before templates can be edited.
- Organisers only see their own workshops. Shared team ownership is not supported.

## Privacy

- Feedback comments and Learning Pulse responses are **shown to organisers without names**, but this is a presentation choice: the rows are linked to the student's account in the database and an organiser with API skills could look up who wrote them for their own workshops. This is stated to students in the UI.
- Students' names are visible to the organiser of a workshop they attended or requested resources for (needed for attendance and follow-up).

## Product scope

- Workshops are single-day (one date with start and end times), times are UK time only.
- No notifications (by design for the MVP): students check "My requests" for updates.
- Feedback and Learning Pulse cannot be edited after submission.
- No export (CSV) of attendance or feedback.
- Topic grouping is by exact text after lower-casing and trimming. "JOINs" and "SQL JOINs" count as different topics; organiser-defined focus topics reduce this.
- Light theme only.
- No rate limiting: a student can submit many resource requests. Supabase Auth rate-limits sign-ups and logins; app-level limits would be added for production.

## Engineering

- **Database tests use a stand-in for Supabase's `auth` schema** on a local Postgres (`tests/db/supabase_stub.sql`). Key rules are additionally checked against the live project by `npm run test:live`.
- End-to-end tests run against the shared Supabase project and leave "[E2E test]" / "[Smoke test]" workshops behind (marked completed). Use `scripts/cleanup-test-data.sql` before a demo.
- Supabase free-tier projects pause after a period of inactivity; open the dashboard before a demo.
- The Supabase CLI (v2.84) needs the database password supplied (`npm run db:push` prompts for it), and direct database connections are blocked on some university networks.

## Ideas from user feedback (not built)

From a presentation and Q&A with a student group on 2026-12-01. Recorded as the group raised them; none are implemented.

| Idea | Notes |
|---|---|
| Password reset | **Built 2026-12-01.** |
| Engagement check: 2–3 short questions after a workshop | Shows students engaged with the content; still not proof of attendance. |
| Location check at check-in (e.g. within 500 m of the venue) | Stronger evidence of presence than a QR code alone; needs location permission; indoor GPS is imprecise. |
| Attendance ranking / brackets per student | Data already exists; brackets (e.g. 1–2, 3–5, 6+ workshops) to be decided. |
| Support contact email | **Built 2026-12-01** (footer, when `NEXT_PUBLIC_SUPPORT_EMAIL` is set). |
| Organiser contact email on the workshop page | **Built 2026-12-01** (optional field, pre-filled with the organiser's email). |
| Canvas integration (a Workshop Connect+ tab in each course, via LTI 1.3, with university single sign-on) | Technically moderate; mainly needs university IT approval, data-protection review and coordination. |
