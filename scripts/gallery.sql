-- Kör en gång i ett nytt Supabase-projekt.
create table public.media (
 id uuid primary key default gen_random_uuid(),
 album text not null check(length(album) between 1 and 80),
 path text unique not null check(path ~ '^[0-9a-f-]+\.(jpg|png|webp|mp4|webm)$'),
 visible boolean not null default true,
 created timestamptz default now()
);
create table public.comments (
 id uuid primary key default gen_random_uuid(),
 film text not null check(length(film) between 1 and 300),
 author text not null check(length(trim(author)) between 1 and 40),
 message text not null check(length(trim(message)) between 1 and 500),
 created timestamptz default now()
);
create index on public.comments(film, created desc);
create table public.hearts (
 film text check(length(film) between 1 and 300),
 visitor uuid, primary key(film,visitor)
);
alter table public.media enable row level security;
alter table public.comments enable row level security;
alter table public.hearts enable row level security;
revoke all on public.media,public.comments,public.hearts from anon, authenticated;
grant select on public.media,public.comments to anon,authenticated;
grant insert(album,path),update(visible) on public.media to authenticated;
grant delete on public.comments to authenticated;
create function public.is_editor() returns boolean language sql stable as $$
 select coalesce(auth.jwt()->'app_metadata'->>'role'='editor',false)
$$;
create policy media_read on public.media for select using(visible or public.is_editor());
create policy media_add on public.media for insert with check(public.is_editor());
create policy media_edit on public.media for update using(public.is_editor());
create policy comments_read on public.comments for select using(true);
create policy comments_remove on public.comments for delete using(public.is_editor());
insert into storage.buckets(id,name,public,allowed_mime_types)
values ('gallery','gallery',true,array['image/jpeg','image/webp','image/png','video/mp4','video/webm']);
create policy gallery_add on storage.objects for insert to authenticated
with check(bucket_id='gallery' and public.is_editor());

create function public.reactions(movie text, browser_id uuid, liked boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if liked then
  insert into public.hearts values(movie,browser_id) on conflict do nothing;
 elsif liked=false then
  delete from public.hearts where film=movie and visitor=browser_id;
 end if;
 return (select jsonb_build_object('total',count(*),'mine',coalesce(bool_or(visitor=browser_id),false))
 from public.hearts where film=movie);
end $$;
create function public.post_comment(movie text, nickname text, body text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtext(movie));
 if exists(select from public.comments where film=movie and created>now()-interval '10 seconds' and author=nickname)
 then raise exception 'Vänta tio sekunder'; end if;
 insert into public.comments(film,author,message) values(movie,nickname,body);
end $$;
grant execute on function public.post_comment(text,text,text),public.reactions(text,uuid,boolean) to anon,authenticated;
