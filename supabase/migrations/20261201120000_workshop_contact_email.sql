-- Optional contact email shown to students on the workshop page.
-- Requested at the student-group Q&A on 2026-12-01 ("who do I ask?").
-- Covered by the existing table-level grants and RLS on workshops: only the
-- owning organiser can set it; students can read it on non-draft workshops.

alter table public.workshops
  add column contact_email text
  constraint workshops_contact_email_check check (
    contact_email is null
    or (char_length(contact_email) <= 254
        and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  );
