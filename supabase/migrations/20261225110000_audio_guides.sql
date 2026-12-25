-- The audio guide: the artist's own voice beside a piece, with a transcript.
--
--   * One recording per piece, kept in a public bucket of its own, in the member's folder.
--   * The address, path and length come together or not at all; the server action builds the
--     path itself. The transcript is the artist's text, edited with the rest of the label.

alter table public.artworks
  add column audio_url text check (char_length(audio_url) <= 2048),
  -- storage path ({owner_id}/{uuid}.m4a), kept to delete the file
  add column audio_path text check (char_length(audio_path) <= 512),
  add column audio_seconds integer check (audio_seconds between 1 and 600),
  add column transcript text check (char_length(transcript) <= 5000),
  add constraint artworks_audio_whole check (num_nonnulls(audio_url, audio_path, audio_seconds) in (0, 3));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio', 'audio', true, 15728640, array['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/webm', 'audio/ogg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "audio bucket: read own files"
  on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "audio bucket: upload into own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "audio bucket: delete own files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
