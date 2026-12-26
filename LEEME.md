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
   En un proyecto nuevo, publica también las funciones `supabase/functions/staff` (colaboradores) y `supabase/functions/cliente` (códigos de acceso) con **Verify JWT** desactivado.
5. Entra en `admin.html`. En cada sección vacía puedes pulsar **Cargar ejemplos** y luego editarlos.
6. En **Configuración**, pon el celular de WhatsApp, la dirección, los horarios y el logo.

## Publicar

Sube la carpeta completa a un hosting de páginas estáticas, como Netlify o Cloudflare Pages. El panel queda en `tu-dominio/admin.html`.

## Antes de abrir al público

- Cambia los precios, barberos y textos de ejemplo por los reales.
- El registro acepta celulares de 9 números que empiezan con 9 (Perú) y solo mayores de 18 años. No se pide DNI.
- Los clientes entran con un código enviado a su celular. Hay que configurar Twilio: sección 17 de `MANUAL.md`.
- Completa los datos marcados en `privacidad.html` y confirma con un abogado qué obligaciones legales te corresponden.
