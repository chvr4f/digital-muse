-- Closing an account or deleting a work looks for every row that points at it. Without these
-- that means reading whole tables, slower with every notification and enquiry ever sent.

create index notifications_actor_idx on public.notifications (actor_id) where actor_id is not null;
create index reports_resolved_by_idx on public.reports (resolved_by) where resolved_by is not null;
create index enquiries_user_idx on public.enquiries (user_id) where user_id is not null;
create index enquiries_artwork_idx on public.enquiries (artwork_id) where artwork_id is not null;
