-- Corrige fail_deposit : l'ancienne version exigeait "ref is null", donc l'update
-- ne matchait jamais un depot deja envoye a FeexPay (ref renseignee) : le depot
-- restait PENDING et le client attendait indefiniment.
create or replace function public.fail_deposit(p_deposit_id uuid, p_error text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_status text;
begin
  update public.deposits
     set status = 'FAILED',
         error  = left(coalesce(nullif(p_error, ''), 'echec'), 500)
   where id = p_deposit_id
     and status in ('PENDING', 'PROCESSING', 'CREATED', 'INITIATED')
  returning status into v_status;

  if v_status is null then
    select status into v_status from public.deposits where id = p_deposit_id;
    return jsonb_build_object('ok', false, 'status', v_status);
  end if;

  return jsonb_build_object('ok', true, 'status', v_status);
end;
$function$;

grant execute on function public.fail_deposit(uuid, text) to anon, authenticated, service_role;
