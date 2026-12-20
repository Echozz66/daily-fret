create table if not exists practice_session (
  user_id integer not null,
  practiced_on text not null,
  seconds integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, practiced_on)
);

create table if not exists practice_scale_log (
  id serial primary key,
  user_id integer not null,
  practiced_on text not null,
  bpm integer not null,
  clean boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists practice_scale_log_user_day
  on practice_scale_log (user_id, practiced_on, created_at desc);

create table if not exists practice_fret_attempt (
  id serial primary key,
  user_id integer not null,
  practiced_on text not null,
  direction text not null,
  string_index integer,
  fret integer,
  prompt text not null,
  answer text not null,
  correct boolean not null,
  reaction_ms integer not null,
  created_at timestamptz not null default now()
);

create index if not exists practice_fret_attempt_user_day
  on practice_fret_attempt (user_id, practiced_on, created_at desc);
