begin;
create table bt.bridge(
 singleton boolean primary key default true check(singleton),
 digest bytea not null, paired_by uuid not null, expires timestamptz not null,
 last_stamp timestamptz, last_count integer
);
revoke all on bt.bridge from public,anon,authenticated;
alter table bt.bridge enable row level security;

create function public.bt_pair(fingerprint text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if bt.role() is distinct from 'owner' then raise exception 'owner required'; end if;
 if fingerprint is null then
   delete from bt.bridge where singleton;
 elsif fingerprint ~ '^[a-f0-9]{64}$' then
   insert into bt.bridge(digest,paired_by,expires)
   values(decode(fingerprint,'hex'),auth.uid(),now()+interval '90 days')
   on conflict(singleton) do update set digest=excluded.digest,paired_by=excluded.paired_by,expires=excluded.expires;
 else raise exception 'bad fingerprint';
 end if;
 insert into public.bt_log(actor,action,item) values(auth.uid(),'bridge.UPDATE',case when fingerprint is null then 'Tắt' else 'Ghép PC' end);
end $$;
revoke all on function public.bt_pair(text) from public,anon;
grant execute on function public.bt_pair(text) to authenticated;

create function public.bt_sync(secret text, batch jsonb default null) returns integer
language plpgsql security definer set search_path='' as $$
declare
 b bt.bridge%rowtype; doc jsonb; entry jsonb; moment timestamptz;
 rp integer; tp integer; matched integer:=0; n int; distinct_ids int;
begin
 if secret is null or secret !~ '^[0-9a-f]{64}$' then raise exception 'unpaired'; end if;
 select * into b from bt.bridge where digest=sha256(convert_to(secret,'UTF8')) and expires>now()
 and exists(select from public.bt_members where id=paired_by and role='owner') for update;
 if not found then raise exception 'unpaired'; end if;
 if batch is null then return 0; end if;
 if octet_length(batch::text)>50000 or jsonb_typeof(batch->'tasks') is distinct from 'array'
 or (batch->>'stamp') is null or (batch->>'stamp') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00\+07:00$' then raise exception 'invalid batch'; end if;
 moment:=(batch->>'stamp')::timestamptz;
 if moment<now()-interval '2 hours' or moment>now()+interval '5 minutes' or moment<=b.last_stamp then raise exception 'stale'; end if;
 select count(*),count(distinct x->>'u') into n,distinct_ids from jsonb_array_elements(batch->'tasks') x;
 if n<>12 or n<>distinct_ids then raise exception 'incomplete'; end if;
 select payload into strict doc from public.bt_docs where kind='office' for update;
 for entry in select value from jsonb_array_elements(batch->'tasks') loop
   if (entry->>'st') is null or entry->>'st' not in ('ok','warn','wait')
    or coalesce(entry->>'u','') !~ '^trig_[A-Za-z0-9]+$'
    or coalesce(entry->>'next','') !~ '^(—|[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2})$'
    or coalesce(entry->>'code','') not in ('verified','blocked','missing','running','pending','error')
    or (entry->>'st'='ok')<>(entry->>'code' in ('verified','blocked'))
    or (entry->>'st'='wait')<>(entry->>'code'='pending') then raise exception 'invalid status'; end if;
   select r.i-1,t.i-1 into strict rp,tp
   from jsonb_array_elements(doc->'rooms') with ordinality r(obj,i)
   cross join lateral jsonb_array_elements(r.obj->'tasks') with ordinality t(obj,i)
   where t.obj->>'u'=entry->>'u' and t.obj->>'source'='claude-pc';
   doc:=jsonb_set(doc,array['rooms',rp::text,'tasks',tp::text],
    (doc#>array['rooms',rp::text,'tasks',tp::text]) || jsonb_build_object(
     'st',entry->>'st','next',entry->>'next','note',case entry->>'code'
      when 'verified' then 'Đã xác minh đầu ra theo kỳ'
      when 'blocked' then 'Dừng đúng quy định, chưa đăng'
      when 'missing' then 'Chưa đủ bằng chứng'
      when 'running' then 'Đang chạy, chưa có kết luận'
      when 'pending' then 'Chưa đến lượt đầu tiên'
      else 'Lỗi hoặc lỡ hạn' end,'checked',batch->>'stamp'));
   matched:=matched+1;
 end loop;
 update public.bt_docs set payload=doc||jsonb_build_object('sync',batch->>'stamp','syncCount',matched) where kind='office';
 update bt.bridge set last_stamp=moment,last_count=matched where singleton and paired_by=b.paired_by;
 return matched;
end $$;
revoke all on function public.bt_sync(text,jsonb) from public;
grant execute on function public.bt_sync(text,jsonb) to anon,authenticated;
commit;
