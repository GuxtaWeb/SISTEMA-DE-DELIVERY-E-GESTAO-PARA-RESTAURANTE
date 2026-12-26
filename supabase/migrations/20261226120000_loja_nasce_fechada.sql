-- A loja nova nasce fechada: só abre quando alguém escolhe "Abrir agora" ou "Seguir os
-- horários" no painel, que confere o cadastro antes.
alter table public.restaurant_settings alter column operation_mode set default 'closed';

-- A linha única já existe desde a migration do restaurante. Só muda se ninguém cadastrou
-- nada nela: restaurante com nome ou telefone, e a demonstração, seguem como estão.
update public.restaurant_settings
  set operation_mode = 'closed'
  where operation_mode = 'schedule' and name is null and phone is null and not is_demo;
