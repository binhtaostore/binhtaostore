begin;
create schema bt;
revoke all on schema bt from public,anon,authenticated;
create table public.bt_members(
 id uuid primary key references auth.users(id),
 label text not null check(length(trim(label)) between 1 and 80),
 role text not null check(role in ('owner','manager','sales','tech','agent','disabled'))
);
create function bt.role() returns text language sql stable security definer set search_path='' as $$
 select role from public.bt_members where id=auth.uid() and role<>'disabled'
 and (role='agent' or auth.jwt()->>'aal'='aal2')
$$;
create table public.bt_docs(
 kind text primary key check(kind in ('prices','office')),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 revision integer not null default 1
);
create table public.bt_jobs(
 id uuid primary key default gen_random_uuid(),
 assignee uuid not null references public.bt_members,
 title text not null check(length(trim(title)) between 1 and 300),
 state text not null default 'new' check(state in ('new','doing','done')),
 result text not null default '' check(length(result)<=2000),
 created_at timestamptz not null default now()
);
create table public.bt_stock(
 sku text primary key check(length(trim(sku)) between 1 and 80),
 qty integer not null check(qty>=0)
);
create table public.bt_ledger(
 id uuid primary key, sku text not null references public.bt_stock,
 delta integer not null, revenue bigint not null, actor uuid not null, created_at timestamptz not null default now()
);
create table public.bt_log(
 id bigint generated always as identity primary key, actor uuid, action text not null,
 item text, created_at timestamptz not null default now()
);
revoke all on public.bt_members,public.bt_docs,public.bt_jobs,public.bt_stock,public.bt_ledger,public.bt_log from public,anon,authenticated;
alter table public.bt_members enable row level security;
alter table public.bt_docs enable row level security;
alter table public.bt_jobs enable row level security;
alter table public.bt_stock enable row level security;
alter table public.bt_ledger enable row level security;
alter table public.bt_log enable row level security;
grant select on public.bt_members,public.bt_docs,public.bt_jobs,public.bt_stock,public.bt_ledger,public.bt_log to authenticated;
grant insert(id,label,role),update(label,role) on public.bt_members to authenticated;
grant insert(kind,payload),update(payload) on public.bt_docs to authenticated;
grant insert(assignee,title),update(state,result) on public.bt_jobs to authenticated;

create policy members_read on public.bt_members for select to authenticated
 using(id=auth.uid() or bt.role() in ('owner','manager'));
create policy members_add on public.bt_members for insert to authenticated
 with check(bt.role()='owner' and role<>'owner' and id<>auth.uid());
create policy members_edit on public.bt_members for update to authenticated
 using(bt.role()='owner' and role<>'owner' and id<>auth.uid())
 with check(role<>'owner' and id<>auth.uid());
create policy docs_read on public.bt_docs for select to authenticated
 using(bt.role() in ('owner','manager') or (kind='prices' and bt.role()='sales'));
create policy docs_write on public.bt_docs for all to authenticated
 using(bt.role() in ('owner','manager')) with check(bt.role() in ('owner','manager'));
create policy jobs_read on public.bt_jobs for select to authenticated
 using(bt.role() in ('owner','manager') or (assignee=auth.uid() and bt.role() is not null));
create policy jobs_add on public.bt_jobs for insert to authenticated
 with check(bt.role() in ('owner','manager'));
create policy jobs_edit on public.bt_jobs for update to authenticated
 using(bt.role() in ('owner','manager') or (assignee=auth.uid() and bt.role() is not null));
create policy stock_read on public.bt_stock for select to authenticated
 using(bt.role() in ('owner','manager','sales','tech'));
create policy ledger_read on public.bt_ledger for select to authenticated using(bt.role() in ('owner','manager'));
create policy log_read on public.bt_log for select to authenticated using(bt.role() in ('owner','manager'));

create function bt.audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='bt_docs' and tg_op='UPDATE' then new.revision:=old.revision+1; end if;
 insert into public.bt_log(actor,action,item) values(auth.uid(),tg_table_name||'.'||tg_op,
 coalesce(to_jsonb(new)->>'id',to_jsonb(new)->>'kind'));
 return new;
end $$;
create trigger audit_member before insert or update on public.bt_members for each row execute function bt.audit();
create trigger audit_doc before insert or update on public.bt_docs for each row execute function bt.audit();
create trigger audit_job before insert or update on public.bt_jobs for each row execute function bt.audit();
create trigger audit_ledger before insert on public.bt_ledger for each row execute function bt.audit();

-- Each sale records the total paid for the line, in whole VND.
create function public.bt_move(request_id uuid, product text, units int, amount bigint)
returns void language plpgsql security definer set search_path='' as $$
declare r text:=bt.role(); k text:=upper(trim(product));
begin
 if r is null or r not in ('owner','manager','sales') or units is null or amount is null
 or units=0 or abs(units)>100000 or (units>0 and (r='sales' or amount<>0))
 or (units<0 and amount not between 1 and 999999999999) then raise exception 'invalid movement'; end if;
 if units>0 then
 insert into public.bt_stock(sku,qty) values(k,units)
 on conflict(sku) do update set qty=public.bt_stock.qty+excluded.qty;
 else
 update public.bt_stock set qty=qty+units where sku=k and qty>=-units;
 if not found then raise exception 'insufficient stock'; end if;
 end if;
 insert into public.bt_ledger values(request_id,k,units,amount,auth.uid(),now());
end $$;
revoke all on function public.bt_move(uuid,text,int,bigint) from public,anon;
grant execute on function public.bt_move(uuid,text,int,bigint) to authenticated;
create view public.bt_daily with(security_invoker=true) as
 select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,
 sum(revenue)::text as total, sum(greatest(0,-delta)) as sold
 from public.bt_ledger group by 1;
revoke all on public.bt_daily from public,anon;
grant select on public.bt_daily to authenticated;
commit;
