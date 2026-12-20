create table if not exists "user" (
  id serial primary key,
  name text unique not null,
  password text not null,
  user_data text default '{}'
);

create table if not exists invitation (
  code text primary key,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists market (
  id serial primary key,
  created_at timestamptz not null default now(),
  content text,
  created_by integer,
  type text,
  is_public boolean default false
);

create table if not exists share (
  uuid text primary key,
  content text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  name text,
  one_song boolean default false
);

create table if not exists post (
  id serial primary key,
  title text,
  content text,
  user_id integer,
  one_song boolean default false
);

insert into invitation (code, used)
values
  ('REPLICAINVITE01', false),
  ('REPLICAINVITE02', false),
  ('REPLICAINVITE03', false),
  ('REPLICAINVITE04', false),
  ('REPLICAINVITE05', false)
on conflict (code) do nothing;
