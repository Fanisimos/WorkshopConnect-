-- Organisers can hide an off-topic feedback comment from their insights.
-- Added after the first real-user trial (2026-11-12), where a student left a
-- joke comment. Hiding is reversible and only affects the organiser's view:
-- the rating still counts and the student still sees their own comment.

alter table public.feedback
  add column comment_hidden boolean not null default false;

-- Organisers may change this one column and nothing else (rating and comment
-- stay read-only for everyone).
grant update (comment_hidden) on public.feedback to authenticated;

-- ...and only on feedback for workshops they own. Students have no update
-- policy, so their updates match zero rows.
create policy "feedback: owner hides comments"
  on public.feedback for update to authenticated
  using (public.owns_workshop(workshop_id))
  with check (public.owns_workshop(workshop_id));
