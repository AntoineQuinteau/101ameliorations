-- Contract step of the klash -> report rename
-- (20261219090000_rename_klash_to_report.sql): drops the compatibility layer
-- that kept the old names working for the bundle deployed before it.
--
-- Safe once that migration and the bundle built with it are in production:
-- no bundle from the rename onwards uses any of the names dropped here.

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
