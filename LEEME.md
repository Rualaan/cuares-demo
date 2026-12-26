# Página web de Cuares

- `index.html`: página del cliente.
- `admin.html`: panel administrativo.

Mientras `assets/js/config.js` no tenga la clave de Supabase, todo funciona en **modo demo**: los cambios se guardan solo en ese navegador.

## Conectar Supabase

1. En Supabase, abre **SQL Editor > New query**, pega todo `supabase/schema.sql` y pulsa **Run**.
2. En **Authentication > Users > Add user**, crea tu usuario con correo y una contraseña fuerte.
3. En el SQL Editor, ejecuta esto con tu correo:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TU-CORREO@ejemplo.com';
   ```

4. En **Settings > API Keys**, copia la clave **publishable** y pégala en `supabaseKey`, en `assets/js/config.js`. Nunca uses la clave `secret` ni `service_role`.
   En un proyecto nuevo, publica también la función `supabase/functions/staff` con **Verify JWT** desactivado; sin ella no se pueden gestionar colaboradores.
5. Entra en `admin.html`. En cada sección vacía puedes pulsar **Cargar ejemplos** y luego editarlos.
6. En **Configuración**, pon el celular de WhatsApp, la dirección, los horarios y el logo.

## Publicar

Sube la carpeta completa a un hosting de páginas estáticas, como Netlify o Cloudflare Pages. El panel queda en `tu-dominio/admin.html`.

## Antes de abrir al público

- Cambia los precios, barberos y textos de ejemplo por los reales.
- El registro acepta DNI de 8 números y celulares de 9 que empiezan con 9 (Perú).
- El DNI funciona como clave de acceso y es una protección básica. Por eso la cuenta muestra pocos datos y se bloquea 15 minutos tras 5 intentos fallidos.
- Guardas datos personales: revisa qué obligaciones legales te corresponden y publica una política de privacidad.
