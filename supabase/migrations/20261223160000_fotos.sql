-- Fotos: o bucket `cardapio`. Qualquer pessoa abre uma foto pelo endereço; só o administrador
-- lista, envia, troca e apaga.

-- Sem SVG, que pode levar script. 10 MiB cabem numa foto de celular em resolução cheia.
-- Os mesmos limites estão em config.toml: no banco local, a CLI grava os de lá por cima.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('cardapio', 'cardapio', true, 10485760, array['image/webp', 'image/avif', 'image/jpeg', 'image/png']);

-- `public` já libera abrir pelo endereço. Sem política de leitura para o visitante, ele não lista.
create policy cardapio_photos_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'cardapio' and (select private.is_admin()))
  with check (
    bucket_id = 'cardapio' and (select private.is_admin())
    -- O Storage não confere os tipos do bucket ao copiar nem no envio em partes sem tipo, e um
    -- SVG passaria por ali. Tipo ausente passa: há etapas do envio em que ele ainda não existe.
    and coalesce(metadata ->> 'mimetype' in ('image/webp', 'image/avif', 'image/jpeg', 'image/png'), true)
  );
