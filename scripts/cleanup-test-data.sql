-- =====================================================================
-- Remove automated-test data before a demo.
-- Run in the Supabase SQL Editor (it needs admin rights, because test
-- workshops have attendance and cannot be deleted through the app).
--
-- Deletes every workshop whose title starts with "[E2E test]" or
-- "[Smoke test]", together with its attendance, feedback, Learning Pulse
-- responses, requests and resources. Nothing else is touched.
-- Optionally (bottom) deletes the two test accounts.
-- =====================================================================
-- No temp table: the Supabase SQL Editor may run each statement separately,
-- which drops an "on commit drop" temp table straight away.
begin;

delete from public.resource_requests        where workshop_id in (select id from public.workshops where title like '[E2E test]%' or title like '[Smoke test]%');
delete from public.learning_pulse_responses where workshop_id in (select id from public.workshops where title like '[E2E test]%' or title like '[Smoke test]%');
delete from public.feedback                 where workshop_id in (select id from public.workshops where title like '[E2E test]%' or title like '[Smoke test]%');
delete from public.attendance               where workshop_id in (select id from public.workshops where title like '[E2E test]%' or title like '[Smoke test]%');
delete from public.resources                where workshop_id in (select id from public.workshops where title like '[E2E test]%' or title like '[Smoke test]%');
delete from public.workshops                where title like '[E2E test]%' or title like '[Smoke test]%';

-- The automated test student's request for organiser access (so it doesn't
-- sit in the admin's pending list).
delete from public.organiser_access_requests
where user_id in (select id from auth.users where email in ('xspot1995+wcstudent@hotmail.com', 'xspot1995+wcorganiser@hotmail.com'));

-- Optional: also remove the test accounts (cascades to their remaining rows).
-- delete from auth.users where email in ('xspot1995+wcstudent@hotmail.com', 'xspot1995+wcorganiser@hotmail.com');

commit;
