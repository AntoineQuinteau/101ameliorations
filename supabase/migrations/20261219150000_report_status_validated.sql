-- Adds the `validated` report status: the association (moderator or admin)
-- confirms the authority's work on a resolved report. It is the last state
-- of the pipeline, after `resolved` (spec §3); the transitions and the map
-- filters that use it live in the next migration.
--
-- Split into its own migration on purpose: Postgres requires a new enum
-- value to be committed before it can be referenced ("unsafe use of new
-- value"), same as 20261219110000_report_status_transmitted.sql.
alter type public.report_status add value 'validated' after 'resolved';
