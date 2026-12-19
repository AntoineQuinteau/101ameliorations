-- Adds the `transmitted` report status: a moderator (or admin) has forwarded
-- the report to the authority. It sits between `new` and `acknowledged` in
-- the processing pipeline (spec §3); the transitions that use it live in the
-- next migration.
--
-- Split into its own migration on purpose: Postgres requires a new enum
-- value to be committed before it can be referenced ("unsafe use of new
-- value"), same as 20260917004504_klash_category_enum_values.sql.
alter type public.report_status add value 'transmitted' before 'acknowledged';
