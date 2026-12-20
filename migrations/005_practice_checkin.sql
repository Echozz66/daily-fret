create table if not exists practice_checkin (
  id serial primary key,
  user_id integer not null,
  practiced_on text not null,
  minutes integer not null default 1,
  note text,
  source text not null default 'theory',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, practiced_on)
);

create table if not exists practice_recording (
  id serial primary key,
  user_id integer not null,
  practiced_on text not null,
  kind text not null,
  title text not null,
  mime text not null,
  size integer not null,
  duration_seconds integer,
  storage_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists practice_recording_user_day
  on practice_recording (user_id, practiced_on);

create table if not exists practice_activity (
  id serial primary key,
  user_id integer not null,
  practiced_on text not null,
  activity text not null,
  seconds integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, practiced_on, activity)
);
