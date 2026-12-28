-- No Data API access. All reads and writes go through the Travelbook Edge Function.
create schema travelbook;
revoke all on schema travelbook from public, anon, authenticated;

create table travelbook.trips (
 id uuid primary key,
 owner uuid not null references auth.users on delete cascade,
 title text not null,
 start_date date not null,
 end_date date not null check(end_date >= start_date),
 fx jsonb not null,
 share uuid unique,
 version integer not null default 1
);
create index trips_owner on travelbook.trips(owner);

-- A null grant means editor. Followers lose access when the trip's share changes.
create table travelbook.members (
 trip uuid not null references travelbook.trips on delete cascade,
 person uuid not null references auth.users on delete cascade,
 grant_id uuid,
 primary key(trip,person)
);
create index member_trips on travelbook.members(person);
create table travelbook.entries (
 id uuid primary key,
 trip uuid not null references travelbook.trips on delete cascade,
 author uuid not null references auth.users,
 kind text not null check(kind in ('plan','story','stop','expense')),
 day date,
 source uuid unique references travelbook.entries on delete set null,
 personal boolean not null default false,
 published timestamptz,
 version integer not null default 1,
 created timestamptz not null default now(),
 data jsonb not null,
 check (kind='story' or (source is null and published is null)),
 check (kind='plan' or day is not null)
);
create index trip_entries on travelbook.entries(trip,day);
create index author_entries on travelbook.entries(author);
create table travelbook.comments (
 id uuid primary key,
 entry uuid not null references travelbook.entries on delete cascade,
 author uuid not null references auth.users,
 body text not null,
 created timestamptz not null default now()
);
create index entry_comments on travelbook.comments(entry);
create index author_comments on travelbook.comments(author);
create table travelbook.media (
 id uuid primary key,
 trip uuid not null references travelbook.trips on delete cascade,
 entry uuid not null,
 author uuid not null references auth.users,
 mime text not null,
 created timestamptz not null default now()
);
create index media_entry on travelbook.media(trip,entry);
create index media_author on travelbook.media(author);
alter table travelbook.trips enable row level security;
alter table travelbook.members enable row level security;
alter table travelbook.entries enable row level security;
alter table travelbook.comments enable row level security;
alter table travelbook.media enable row level security;
revoke all on all tables in schema travelbook from public, anon, authenticated;
insert into storage.buckets(id,name,public) values ('travelbook','travelbook',false);
