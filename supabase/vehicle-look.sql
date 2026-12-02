-- Carrocería y color del vehículo (registro con foto / AI Scan).
-- Compatible: columnas opcionales, los registros existentes quedan en null
-- y la app funciona antes y después de aplicarla.
alter table public.vehicles
  add column if not exists body_type text,
  add column if not exists color text;

alter table public.vehicles
  drop constraint if exists vehicle_body_type_valid,
  add constraint vehicle_body_type_valid
    check (body_type is null or body_type in ('sedan', 'hatch', 'coupe', 'suv', 'utility', 'pickup')),
  drop constraint if exists vehicle_color_hex,
  add constraint vehicle_color_hex
    check (color is null or color ~ '^#[0-9a-f]{6}$');

-- Limita el permiso a los campos de apariencia. RLS sigue exigiendo
-- que el cliente solo pueda registrar vehículos propios.
grant insert (body_type, color) on public.vehicles to authenticated;
