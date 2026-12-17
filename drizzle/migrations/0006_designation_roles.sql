-- Designations used by the sales office. Kept in its own migration because a
-- new enum value cannot be used in the same transaction that adds it.
alter type public.app_role add value if not exists 'site_head';
alter type public.app_role add value if not exists 'closing_manager';
alter type public.app_role add value if not exists 'sourcing_manager';
alter type public.app_role add value if not exists 'tele_caller';
alter type public.app_role add value if not exists 'receptionist';
