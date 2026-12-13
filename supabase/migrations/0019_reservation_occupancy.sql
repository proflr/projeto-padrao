-- =============================================================================
-- Horaria — Ocupação visível na reserva de ambientes
--
-- A grade semanal precisa mostrar as aulas já reservadas por colegas; sem isso
-- o professor via "livre" em uma aula ocupada e só descobria o conflito ao
-- tentar reservar. Reservas ativas passam a ser visíveis a qualquer usuário
-- autenticado; o histórico cancelado continua restrito ao dono e à equipe.
-- =============================================================================

drop policy if exists environment_reservations_select_staff_or_own
  on public.environment_reservations;

create policy environment_reservations_select_occupancy
on public.environment_reservations
for select
to authenticated
using (
  status = 'reserved'
  or public.is_staff()
  or exists (
    select 1 from public.teachers teacher
    where teacher.id = environment_reservations.teacher_id
      and teacher.profile_id = auth.uid()
  )
);

notify pgrst, 'reload schema';
