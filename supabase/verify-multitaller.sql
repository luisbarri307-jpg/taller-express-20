-- Run with a DBA in a transaction after binding the singleton. No data persists.
begin;
do $test$
declare
 owner_id uuid := (select user_id from private.platform_owner);
 admin_id uuid:=gen_random_uuid(); client_id uuid:=gen_random_uuid(); worker_id uuid:=gen_random_uuid();
 other_admin uuid:=gen_random_uuid(); other_client uuid:=gen_random_uuid(); other_worker uuid:=gen_random_uuid();
 code uuid; target integer; car uuid; job uuid; msg bigint;
 prefix text:='qa-'||gen_random_uuid()::text; blocked boolean; n integer;
begin
 if owner_id is null then raise exception 'Owner not configured'; end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 set local role authenticated;
 if (public.workshop_context()->>'owner')::boolean is not true then raise exception 'owner missing'; end if;
 code:=public.open_workshop(prefix,prefix||'@example.invalid');
 if public.registration_workshop(code) is distinct from prefix then raise exception 'lookup failed'; end if;
 reset role;
 select id into strict target from private.workshops where signup_code=code;
 insert into auth.users(id,email,raw_user_meta_data,is_sso_user,is_anonymous) values
 (admin_id,prefix||'@example.invalid',jsonb_build_object('registration_code',code),false,false);
 if (select role from public.profiles where id=admin_id)<>'cliente' then raise exception 'unverified access'; end if;
 update auth.users set email_confirmed_at=now() where id=admin_id;
 if not exists(select 1 from public.profiles where id=admin_id and role='administrador' and workshop_id=target) then raise exception 'admin missing'; end if;
 insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at,is_sso_user,is_anonymous) values
 (client_id,prefix||'c@example.invalid',jsonb_build_object('registration_code',code,'role','administrador','workshop_id',1),now(),false,false),
 (other_client,prefix||'o@example.invalid','{}',now(),false,false),
 (other_worker,prefix||'w@example.invalid','{}',now(),false,false),
 (other_admin,prefix||'a@example.invalid','{}',now(),false,false);
 update public.profiles set role='trabajador' where id=other_worker;
 update public.profiles set role='administrador' where id=other_admin;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 set local role authenticated;
 if (select count(*) from public.profiles)<>2 or (select count(*) from public.workshop_operations)<>1
 or not exists(select 1 from public.workshop_operations where id=target and revision=0 and data->'orders'='[]'::jsonb)
 then raise exception 'scope failure'; end if;
 if (public.workshop_context()->>'owner')::boolean then raise exception 'unexpected owner'; end if;
 blocked:=false;
 begin perform public.open_workshop('nested',prefix||'z@example.invalid'); exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'nested creation'; end if;
 if public.add_worker(prefix||'o@example.invalid')<>'unavailable' then raise exception 'wrong invitation'; end if;
 if public.add_worker(prefix||'m@example.invalid')<>'pendiente' then raise exception 'worker not reserved'; end if;
 update public.profiles set role='trabajador' where id=other_client;
 if found then raise exception 'foreign profile'; end if;
 update public.workshop_operations set revision=revision+1 where id=1;
 if found then raise exception 'foreign update'; end if;
 update public.workshop_operations set revision=revision+1 where id=target;
 if not found then raise exception 'write'; end if;
 reset role;
 insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at,is_sso_user,is_anonymous) values
 (worker_id,prefix||'m@example.invalid',jsonb_build_object('registration_code',code),now(),false,false);
 if not exists(select 1 from public.profiles where id=worker_id and role='trabajador' and workshop_id=target) then raise exception 'worker'; end if;
 perform set_config('request.jwt.claim.sub',client_id::text,true);
 set local role authenticated;
 if (select count(*) from public.profiles)<>1 or private.current_role()<>'cliente' then raise exception 'client role'; end if;
 insert into public.vehicles(make,model,plate) values('Nissan','Versa','ABC123') returning id into car;
 insert into public.service_requests(vehicle_id,service,description) values(car,'Mantenimiento','Revisión de prueba') returning id into job;
 insert into public.service_messages(request_id,channel,content) values(job,'administrador','Prueba de aislamiento') returning id into msg;
 reset role;
 if (select count(*) from private.service_stage_email where message_id=msg)<>1
 or not exists(select 1 from private.service_stage_email where message_id=msg and recipient_id=admin_id)
 then raise exception 'wrong recipient'; end if;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 set local role authenticated;
 blocked:=false;
 begin update public.service_requests set assigned_worker=other_worker where id=job;
 exception when raise_exception or foreign_key_violation or insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'foreign worker'; end if;
 update public.service_requests set assigned_worker=worker_id where id=job;
 if not found then raise exception 'own worker'; end if;
 insert into public.service_progress(request_id,phase,zone,title,note) values(job,'diagnostico','motor','Prueba','Nota');
 perform set_config('request.jwt.claim.sub',worker_id::text,true);
 if not exists(select 1 from public.vehicles where id=car) then raise exception 'assigned worker read'; end if;
 perform set_config('request.jwt.claim.sub',other_admin::text,true);
 if exists(select 1 from public.profiles where id=client_id) or exists(select 1 from public.vehicles where id=car)
 or exists(select 1 from public.service_requests where id=job) or exists(select 1 from public.service_activity where request_id=job)
 or exists(select 1 from public.service_progress where request_id=job) or exists(select 1 from public.service_messages where id=msg)
 or exists(select 1 from public.service_customer_profiles() where id=client_id)
 or exists(select 1 from public.chat_profiles(job,'administrador')) or exists(select 1 from public.service_contact_names(job))
 then raise exception 'foreign reads'; end if;
 blocked:=false;
 begin insert into public.service_progress(request_id,phase,zone,title,note) values(job,'diagnostico','motor','Prueba','Nota');
 exception when insufficient_privilege then blocked:=true; end;
 if not blocked then raise exception 'foreign progress'; end if;
 reset role;
end; $test$;
select 'multitaller OK' as test;
rollback;