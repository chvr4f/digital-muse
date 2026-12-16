-- How visitors reach the artist from the museum's last wall. Both optional; they
-- are public once the museum is open (profiles of published museums are readable
-- by anyone), so the Studio says so next to the fields.

alter table public.profiles
  add column contact_email text
    check (contact_email is null or (char_length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  add column website text
    check (website is null or (char_length(website) <= 2048 and website ~ '^https?://[^[:space:]]+$'));

grant update (contact_email, website) on public.profiles to authenticated;
