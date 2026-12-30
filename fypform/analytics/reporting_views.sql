-- Run deliberately as database owner; grant SELECT only to a dedicated reporting role.
-- These views contain sensitive institutional records. Do not publish publicly.
CREATE SCHEMA IF NOT EXISTS reporting;
CREATE OR REPLACE VIEW reporting.students AS
SELECT id AS student_id, advisor_id FROM student_roster;
CREATE OR REPLACE VIEW reporting.academic_results AS
SELECT linked.verified_student_id AS student_id, r.period,
 NULLIF(r.data->>'gpa','')::numeric AS gpa,
 NULLIF(r.data->>'cgpa','')::numeric AS cgpa,
 r.updated_at AS recorded_at, 'student_confirmed'::text AS provenance
FROM clerk_student_records r
JOIN clerk_student_records linked ON linked.clerk_user_id=r.clerk_user_id AND linked.period='current'
WHERE r.period<>'current' AND linked.verified_student_id IS NOT NULL;
CREATE OR REPLACE VIEW reporting.progress AS
SELECT linked.verified_student_id AS student_id, p.id AS snapshot_id,p.semester,
 (p.data->>'date')::date AS reporting_date, p.created_at AS recorded_at,
 c->>'code' AS course_code, NULLIF(c->>'credits','')::numeric AS credits,
 NULLIF(c->>'attendance','')::numeric AS attendance,
 (c->>'repeat')::boolean AS repeat_course, 'student_entered'::text AS provenance
FROM progress_snapshots p
JOIN clerk_student_records linked ON linked.clerk_user_id=p.clerk_user_id AND linked.period='current'
CROSS JOIN LATERAL json_array_elements(p.data->'courses') c
WHERE linked.verified_student_id IS NOT NULL;
CREATE OR REPLACE VIEW reporting.support_cases AS
SELECT r.id AS case_id,linked.verified_student_id AS student_id,r.status,r.created_at,r.updated_at
FROM support_requests r
JOIN clerk_student_records linked ON linked.clerk_user_id=r.clerk_user_id AND linked.period='current'
WHERE linked.verified_student_id IS NOT NULL;
-- Private notes, messages, credentials, names, email and document evidence are excluded.
-- updated_at is NOT first response time. That event is not captured in current live records.
