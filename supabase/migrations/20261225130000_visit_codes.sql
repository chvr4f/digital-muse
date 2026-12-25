-- The scrambled code that tells one visit from another is for counting only. Artists could read
-- it through the API, and so see that the same (nameless) visitor came on Monday and on Friday.
-- Now they get sums only: this week's figures and the Visitors report.

-- every part of it is already limited to the signed-in artist's own museum and work
alter function public.studio_week_stats() security definer;

revoke all on public.museum_visits from authenticated;
drop policy "visits: owner reads" on public.museum_visits;
