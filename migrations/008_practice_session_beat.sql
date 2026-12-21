create table if not exists practice_session_beat (
  user_id integer not null,
  beat_id text not null,
  practiced_on text not null,
  seconds integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, beat_id)
);
