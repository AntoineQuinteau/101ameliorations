-- Contract step of the klash -> report rename
-- (supabase/migrations/20261219090000_rename_klash_to_report.sql).
--
-- NOT applied yet: this folder is outside supabase/migrations on purpose.
-- Move this file into supabase/migrations (with a fresh timestamp) in the
-- release AFTER the rename is in production, once no deployed bundle still
-- uses the old names. A bundle built from the rename onwards never does.

drop view public.klashes_public;
drop view public.klash_photos;
drop view public.klashes;

drop function public.create_klash(
  double precision, double precision, public.report_category, public.report_importance,
  text, text, text, text
);
drop function public.klashes_in_bbox(
  double precision, double precision, double precision, double precision
);
drop function public.klashes_nearby(double precision, double precision, double precision);
drop function public.change_klash_status(uuid, public.report_status, text);
drop function public.get_klash_author_contact(uuid);

drop trigger comments_sync_legacy_klash_id on public.comments;
drop trigger confirmations_sync_legacy_klash_id on public.confirmations;
drop trigger status_changes_sync_legacy_klash_id on public.status_changes;
alter table public.comments drop column klash_id;
alter table public.confirmations drop column klash_id;
alter table public.status_changes drop column klash_id;
drop function public.sync_legacy_klash_id();

-- And delete supabase/tests/legacy_klash_names_test.sql, which tests this layer.
