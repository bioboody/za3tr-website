-- ZA3TR database setup for Supabase.
-- Run this in Supabase SQL Editor as the project owner.
-- Admin authorization depends on app_metadata.role = 'admin'.

create extension if not exists pgcrypto;

create table if not exists public.menu_categories (
  id text primary key,
  label text not null check (char_length(label) between 1 and 80),
  sort_order integer not null default 0,
  is_pending boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id text primary key,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 600),
  ingredients text not null default '' check (char_length(ingredients) <= 600),
  price integer not null check (price > 0),
  category_id text not null references public.menu_categories(id) on update cascade on delete restrict,
  image_url text not null default '',
  image_alt text not null default '',
  is_placeholder_image boolean not null default false,
  is_available boolean not null default true,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.menu_items(id) on update cascade on delete cascade,
  author_name text not null check (char_length(trim(author_name)) between 2 and 60),
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 3 and 700),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists menu_items_category_sort_idx on public.menu_items(category_id, sort_order);
create index if not exists reviews_product_approved_idx on public.reviews(product_id, is_approved, created_at desc);

create or replace function public.za3tr_is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.reviews enable row level security;

-- Public may read categories and published menu items only.
drop policy if exists "Public can read categories" on public.menu_categories;
create policy "Public can read categories" on public.menu_categories
for select to anon, authenticated using (true);

drop policy if exists "Admins manage categories" on public.menu_categories;
create policy "Admins manage categories" on public.menu_categories
for all to authenticated using (public.za3tr_is_admin()) with check (public.za3tr_is_admin());

drop policy if exists "Public can read published menu" on public.menu_items;
create policy "Public can read published menu" on public.menu_items
for select to anon, authenticated using (is_published = true);

drop policy if exists "Admins manage menu" on public.menu_items;
create policy "Admins manage menu" on public.menu_items
for all to authenticated using (public.za3tr_is_admin()) with check (public.za3tr_is_admin());

-- Public can read approved reviews and submit new pending reviews.
drop policy if exists "Public can read approved reviews" on public.reviews;
create policy "Public can read approved reviews" on public.reviews
for select to anon, authenticated using (is_approved = true);

drop policy if exists "Public can submit pending reviews" on public.reviews;
create policy "Public can submit pending reviews" on public.reviews
for insert to anon, authenticated
with check (
  is_approved = false
  and char_length(trim(author_name)) between 2 and 60
  and char_length(trim(comment)) between 3 and 700
  and rating between 1 and 5
  and exists (select 1 from public.menu_items m where m.id = product_id and m.is_published = true)
);

drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins moderate reviews" on public.reviews
for all to authenticated using (public.za3tr_is_admin()) with check (public.za3tr_is_admin());

-- Public reads image objects; only admins may upload, replace, or delete them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view menu images" on storage.objects;
create policy "Public can view menu images" on storage.objects
for select to anon, authenticated using (bucket_id = 'menu-images');

drop policy if exists "Admins upload menu images" on storage.objects;
create policy "Admins upload menu images" on storage.objects
for insert to authenticated with check (bucket_id = 'menu-images' and public.za3tr_is_admin());

drop policy if exists "Admins update menu images" on storage.objects;
create policy "Admins update menu images" on storage.objects
for update to authenticated using (bucket_id = 'menu-images' and public.za3tr_is_admin())
with check (bucket_id = 'menu-images' and public.za3tr_is_admin());

drop policy if exists "Admins delete menu images" on storage.objects;
create policy "Admins delete menu images" on storage.objects
for delete to authenticated using (bucket_id = 'menu-images' and public.za3tr_is_admin());

-- Enable live menu updates when the standard Supabase publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.menu_items;
    exception when duplicate_object then
      null;
    end;
    begin
      alter publication supabase_realtime add table public.menu_categories;
    exception when duplicate_object then
      null;
    end;
  end if;
end $$;
