-- Local sample data only. Every person, place and study here is made up.
-- All accounts use the password: sample-password

create function pg_temp.act_as(p_member uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_member, 'role', 'authenticated')::text, false);
$$;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email,
  extensions.crypt('sample-password', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('name', name, 'account_type', type), now(), now(), '', '', '', ''
from (values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'sample-a@example.com', 'Sample Member A', 'student'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'sample-b@example.com', 'Sample Member B', 'researcher'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'sample-c@example.com', 'Sample Member C', 'faculty'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'sample-d@example.com', 'Sample Member D', 'mentor'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'sample-e@example.com', 'Sample Member E', 'student'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'sample-moderator@example.com', 'Sample Moderator', 'faculty')
) v (id, email, name, type);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  'email', now(), now(), now() from auth.users;

update public.profiles set is_moderator = true where handle = 'sample-moderator';

update public.profiles p set bio = v.bio, current_work = v.work, interests = v.interests::text[], skills = v.skills::text[], links = v.links::jsonb
from (values
  ('sample-member-a', 'Sample profile. Interested in software for places where the network is unreliable.', 'Exploring offline-first design', '{Health,Software}', '{React,"Field interviews"}', '{"website":"https://example.com/sample-a"}'),
  ('sample-member-b', 'Sample profile. Builds low-cost sensors and keeps the calibration notes.', 'Calibrating dust sensors', '{Environment,Engineering}', '{Hardware,Python}', '{}'),
  ('sample-member-c', 'Sample profile. Works on text corpora in Nepali.', 'Cleaning a Nepali text corpus', '{Language,Computing}', '{Annotation,Statistics}', '{"orcid":"https://example.com/sample-c"}'),
  ('sample-member-d', 'Sample profile. Reads drafts and asks about sampling.', '', '{Education,Health}', '{"Survey design"}', '{}'),
  ('sample-member-e', '', '', '{}', '{}', '{}')
) v (handle, bio, work, interests, skills, links) where p.handle = v.handle;

insert into public.affiliations (member_id, organisation, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Example College', 'BSc student'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Example Institute of Air', 'Researcher'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Example University', 'Lecturer');

insert into public.contributions (id, type, creator_id, title, question, body, details, refs, fields, tags, seeking, status, visibility) values
  ('cccccccc-0000-4000-8000-000000000001', 'idea', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Can offline-first apps help rural clinics?',
   'Which clinic records still need to be written while the connection is down, and for how long?',
   E'This is sample text. A health post in the hills may lose its connection for hours at a time. Most record systems assume it never does.\n\nThe idea is to keep a small set of records on the device and reconcile them when the network returns. I would like to hear which records matter most, and what goes wrong today when two people edit the same one.\n\nI have not spoken to any clinics yet. That is the first gap.',
   '{}', array['Sample paper on offline data sync https://example.com/offline-sync', 'Sample survey of clinic software'],
   array['Health', 'Computing'], array['offline-first', 'clinics'], 'Someone who has worked in a health post', 'open', 'public'),
  ('cccccccc-0000-4000-8000-000000000002', 'idea', 'aaaaaaaa-0000-4000-8000-000000000002',
   'How do we measure dust in classrooms?',
   'Can a low-cost sensor give a reading that a school would act on?',
   E'This is sample text. Classrooms near a busy road fill with dust by mid-morning, and nobody records it.\n\nBefore building anything I want to agree on what one useful measurement looks like: where the sensor sits, how long it runs, and what number a head teacher could use.',
   '{}', '{}', array['Environment', 'Education'], array['air-quality', 'sensors'], 'A school willing to host one sensor', 'open', 'public'),
  ('cccccccc-0000-4000-8000-000000000003', 'resource', 'aaaaaaaa-0000-4000-8000-000000000003',
   'नेपाली पाठ सङ्ग्रह: sample text dataset',
   '',
   E'यो नमुना सामग्री हो। नेपाली भाषाका छोटा वाक्यहरूको सङ्ग्रह, वर्तनी र विरामचिह्न सच्याइएको।\n\nA made-up dataset entry: 5,000 short Nepali sentences with spelling and punctuation corrected, for testing search and text recognition.',
   '{"resource_kind":"dataset","link":"https://example.com/nepali-text","license":"CC BY 4.0"}', '{}',
   array['Language', 'Computing'], array['nepali', 'corpus'], '', 'completed', 'public'),
  ('cccccccc-0000-4000-8000-000000000004', 'proposal', 'aaaaaaaa-0000-4000-8000-000000000003',
   'Reading old land records with Nepali text recognition',
   'How accurate must recognition be before a clerk prefers it to typing?',
   E'This is sample text. Handwritten land records are slow to search. Recognition does not need to be perfect to be useful, but nobody has said how good is good enough.',
   '{"objectives":"Measure clerk time per page with and without recognition.\nPublish the error types that cost the most time.","method":"Forty sample pages, two clerks, alternating order.","plan":"Month 1: collect pages. Month 2: trials. Month 3: write up."}',
   '{}', array['Language', 'Governance'], array['ocr', 'nepali', 'archives'], 'A co-researcher with archive access', 'open', 'public'),
  ('cccccccc-0000-4000-8000-000000000005', 'idea', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Soil sensor logs from the terrace plots', '', 'Sample private draft. Not ready to share.', '{}', '{}',
   array['Agriculture'], array['sensors'], '', 'open', 'private'),
  ('cccccccc-0000-4000-8000-000000000006', 'idea', 'aaaaaaaa-0000-4000-8000-000000000004',
   'Do students read the methods section?',
   'What do first-year students skip, and why?',
   E'This is sample text. A short reading task, then an interview. Looking for comments on whether the task gives the game away.',
   '{}', '{}', array['Education'], array['reading', 'methods'], '', 'open', 'collaborators');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select public.publish_contribution('cccccccc-0000-4000-8000-000000000001', 'public');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select public.publish_contribution('cccccccc-0000-4000-8000-000000000002', 'public');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select public.publish_contribution('cccccccc-0000-4000-8000-000000000003', 'public');
select public.publish_contribution('cccccccc-0000-4000-8000-000000000004', 'public');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select public.publish_contribution('cccccccc-0000-4000-8000-000000000006', 'collaborators');

insert into public.comments (id, contribution_id, parent_id, author_id, body) values
  ('dddddddd-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', null, 'aaaaaaaa-0000-4000-8000-000000000002',
   'Which clinics? A post with one nurse and a hospital ward will answer this differently.'),
  ('dddddddd-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Good point @sample-member-b. I will narrow it to posts with one or two staff.'),
  ('dddddddd-0000-4000-8000-000000000003', 'cccccccc-0000-4000-8000-000000000001', null, 'aaaaaaaa-0000-4000-8000-000000000004',
   'Ask what they do on paper today. The paper form usually tells you which records matter.');
insert into public.reactions (contribution_id, comment_id, member_id, kind) values
  ('cccccccc-0000-4000-8000-000000000001', null, 'aaaaaaaa-0000-4000-8000-000000000003', 'insightful'),
  ('cccccccc-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'insightful');

-- A running project, grown from the classroom dust question.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
do $$
declare v uuid;
begin
  v := public.promote_to_project('cccccccc-0000-4000-8000-000000000002');
  update public.contributions set title = 'Air quality sensing pilot', seeking = 'A co-researcher who knows schools',
    body = 'This is sample text. Two sensors, one classroom, four weeks. We publish the readings and what we got wrong.' where id = v;
  update public.projects set objective = 'Produce one dust reading per school day that a head teacher finds useful enough to act on.' where contribution_id = v;
  insert into public.project_members (project_id, member_id, role) values
    (v, 'aaaaaaaa-0000-4000-8000-000000000001', 'co_researcher'),
    (v, 'aaaaaaaa-0000-4000-8000-000000000003', 'contributor'),
    (v, 'aaaaaaaa-0000-4000-8000-000000000004', 'mentor');
  update public.contribution_members m set is_author = c.author, credit = c.credit from (values
    ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, true, 'Hardware, calibration'),
    ('aaaaaaaa-0000-4000-8000-000000000001'::uuid, true, 'Study design, data'),
    ('aaaaaaaa-0000-4000-8000-000000000003'::uuid, false, 'Literature')
  ) c (id, author, credit) where m.contribution_id = v and m.member_id = c.id;
  insert into public.tasks (project_id, title, status, assignee_id, due_on) values
    (v, 'Calibrate the second sensor', 'todo', 'aaaaaaaa-0000-4000-8000-000000000002', current_date + 5),
    (v, 'Read three papers on classroom dust', 'todo', 'aaaaaaaa-0000-4000-8000-000000000003', null),
    (v, 'Collect week one readings', 'doing', 'aaaaaaaa-0000-4000-8000-000000000001', current_date + 2),
    (v, 'Write the objective', 'done', 'aaaaaaaa-0000-4000-8000-000000000001', null);
  insert into public.milestones (project_id, title, done) values (v, 'Design', true), (v, 'Collect', false), (v, 'Analyse', false);
  insert into public.project_entries (project_id, kind, title, body, url) values
    (v, 'update', 'Sensor assembled', 'First sensor runs for a full day on one battery.', ''),
    (v, 'document', 'Sampling plan, draft 3', '', 'https://example.com/sampling-plan'),
    (v, 'reference', 'Sample paper on low-cost dust sensors', '', 'https://example.com/dust-sensors'),
    (v, 'result', 'Day one readings', 'Morning readings were about twice the afternoon ones. One day only, so not a finding yet.', '');
end $$;
select set_config('request.jwt.claims', '', false);

insert into public.follows (member_id, kind, value) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'field', 'Health'),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'field', 'Language');
