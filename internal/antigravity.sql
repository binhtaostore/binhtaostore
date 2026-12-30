-- One independent, revocable device. Never writes to the office document.
begin;
create table bt.ag_device (
 singleton boolean primary key default true check (singleton),
 fingerprint bytea not null check (octet_length(fingerprint)=32),
 linked_by uuid not null references public.bt_members(id),
 expires_at timestamptz not null,
 checked_at timestamptz,
 outcome text check (outcome in ('ok','warn')),
 check ((checked_at is null)=(outcome is null))
);
alter table bt.ag_device enable row level security;
revoke all on bt.ag_device from public, anon, authenticated;

create function public.bt_ag_link(device_hash text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if bt.role() is distinct from 'owner' then raise exception 'owner required'; end if;
 if device_hash is null then
  delete from bt.ag_device where singleton;
 elsif device_hash ~ '^[0-9a-f]{64}$' then
  insert into bt.ag_device (fingerprint,linked_by,expires_at)
    values(decode(device_hash,'hex'),auth.uid(),now()+interval '90 days');
 else raise exception 'invalid fingerprint';
 end if;
 insert into public.bt_log(actor,action,item)
 values(auth.uid(),'antigravity.UPDATE',case when device_hash is null then 'Ngắt Antigravity' else 'Ghép Antigravity' end);
end $$;
revoke all on function public.bt_ag_link(text) from public,anon,authenticated;
grant execute on function public.bt_ag_link(text) to authenticated;

create function public.bt_ag_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if coalesce(bt.role(),'') not in ('owner','manager') then raise exception 'access denied'; end if;
 select jsonb_build_object('linked',true,'active',d.expires_at>now() and m.role='owner',
  'expires',d.expires_at,'checked',d.checked_at,'outcome',d.outcome,
  'stale',d.checked_at < now()-interval '26 hours')
 into result from bt.ag_device d join public.bt_members m on m.id=d.linked_by where d.singleton;
 return coalesce(result,'{"linked":false}'::jsonb);
end $$;
revoke all on function public.bt_ag_status() from public,anon,authenticated;
grant execute on function public.bt_ag_status() to authenticated;

create function public.bt_ag_report(device_key text, verdict text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d bt.ag_device%rowtype;
begin
 if device_key is null or device_key !~ '^[0-9a-f]{64}$' then raise exception 'unpaired'; end if;
 select * into d from bt.ag_device where singleton and expires_at>now()
  and fingerprint=sha256(convert_to(device_key,'UTF8'))
  and exists(select 1 from public.bt_members where id=linked_by and role='owner') for update;
 if not found then raise exception 'unpaired'; end if;
 if verdict is null then return jsonb_build_object('paired',true); end if;
 if verdict not in ('ok','warn') then raise exception 'invalid status'; end if;
 if d.checked_at > now()-interval '30 seconds' then raise exception 'too soon'; end if;
 update bt.ag_device set checked_at=now(),outcome=verdict where singleton returning * into d;
 return jsonb_build_object('checked',d.checked_at,'outcome',d.outcome);
end $$;
revoke all on function public.bt_ag_report(text,text) from public,anon,authenticated;
grant execute on function public.bt_ag_report(text,text) to anon;
notify pgrst,'reload schema';
commit;
