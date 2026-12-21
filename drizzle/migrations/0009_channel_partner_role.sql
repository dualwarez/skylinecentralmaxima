-- Channel partners get their own login with a separate, limited role.
alter type public.app_role add value if not exists 'channel_partner';
