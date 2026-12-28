alter table travelbook.trips
  add column cover jsonb,
  add column budget numeric(12,2) check (budget >= 0),
  add column plan_types text[] not null default '{}';

alter table travelbook.media add column name text;
alter table travelbook.comments
  add column retained_visibility text check (retained_visibility in ('private','team'));

create table travelbook.activity (
  id bigint generated always as identity primary key,
  trip uuid not null references travelbook.trips on delete cascade,
  actor uuid references auth.users on delete set null,
  entry uuid references travelbook.entries on delete cascade,
  audience text not null check (audience in ('public','team')),
  section text not null,
  message text not null,
  created timestamptz not null default now()
);
create index activity_trip_recent on travelbook.activity(trip,id desc);
create index activity_actor on travelbook.activity(actor);
create index activity_entry on travelbook.activity(entry);

create table travelbook.activity_reads (
  person uuid not null references auth.users on delete cascade,
  activity bigint not null references travelbook.activity on delete cascade,
  primary key(person,activity)
);
create index activity_reads_activity on travelbook.activity_reads(activity);

alter table travelbook.activity enable row level security;
alter table travelbook.activity_reads enable row level security;
revoke all on travelbook.activity, travelbook.activity_reads from public, anon, authenticated;
