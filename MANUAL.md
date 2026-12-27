# Manual de la web de Cuares

- **[Parte 1. Uso](#parte-1-uso)**: para quien atiende la barbería y cambia precios, fotos y promociones. No requiere conocimientos técnicos.
- **[Parte 2. Mantenimiento](#parte-2-mantenimiento)**: para quien se encarga de los archivos, la publicación y la base de datos.

| Página | Dirección |
|---|---|
| Web del cliente | https://rualaan.github.io/cuares-demo/ |
| Panel administrativo | https://rualaan.github.io/cuares-demo/admin.html |

## Estado al 27 de diciembre de 2026

**La web publicada usa la base de datos real (Supabase).** Lo que se cambia en el panel lo ven los clientes, y las cuentas que crean quedan guardadas en la base.

Pendiente antes de dar la dirección a los clientes:

- [ ] Poner el celular de WhatsApp. Sin él no funcionan las reservas, los pedidos ni las consultas.
- [ ] Poner la dirección y las redes sociales.
- [ ] Revisar los horarios. El domingo figura abierto de 10:00 a 14:00.
- [ ] Reemplazar los servicios, productos, barberos, publicaciones y fotos de ejemplo por los reales. Los de ejemplo están visibles.
- [ ] Completar los datos marcados en amarillo en `privacidad.html` y quitar su aviso de demostración.
- [ ] En Supabase, desactivar el registro de usuarios nuevos ([sección 12](#12-administradores)).

---

# Parte 1. Uso

## 1. Qué puede hacer el cliente

| Acción | Cómo funciona |
|---|---|
| **Reservar cita** | Elige servicio, barbero, día y hora. Se abre WhatsApp con el mensaje escrito y el cliente lo envía. |
| **Comprar** | Añade productos a «Pedido» y pulsa «Pedir por WhatsApp». |
| **Consultar** | Usa el botón verde de WhatsApp o el botón de cada publicación. |
| **Crear cuenta** | Escribe su celular, crea un PIN de 6 números y pone su fecha de nacimiento. Después entra con su celular y su PIN. Solo mayores de 18 años. No se pide DNI. |
| **Ver su regalo** | Si entra a su cuenta el día de su cumpleaños, ve las ofertas especiales. |

Ten en cuenta:

- **La web no guarda reservas ni pedidos.** Todo llega por WhatsApp, y ahí se confirma la hora, el pago y la entrega.
- **La web no sabe si una hora ya está ocupada.** Dos clientes pueden pedir la misma. Lleva tu agenda aparte y confirma cada cita.
- Las horas se ofrecen cada 30 minutos, según el horario del día. La última es antes del cierre, aunque el servicio dure más.
- La web no descuenta stock. Cuando un producto se acabe, márcalo como agotado.

## 2. Entrar al panel

1. Abre `admin.html` (la dirección está al inicio de este manual).
2. Escribe tu correo y contraseña. En modo demo no se piden.
3. Si eres administrador, escribe el código de 6 dígitos de tu aplicación (Google Authenticator o similar). La primera vez se muestra un QR para vincularla.
4. Al terminar en un equipo compartido, pulsa **Cerrar sesión**.

Si arriba aparece el aviso «Modo demo», tus cambios no se están publicando.

Hay dos tipos de usuario:

| | Administrador | Colaborador |
|---|---|---|
| Crear, editar, ordenar y ocultar contenido | Sí | Sí |
| Eliminar contenido | Sí | No |
| Registrar cortes | Sí, de cualquier fecha | Sí, solo de hoy |
| Ver el reporte de ingresos y eliminar cortes | Sí | No |
| Clientes, Configuración, Colaboradores y Auditoría | Sí | No |

## 3. Manejar el contenido

Las secciones **Publicaciones, Productos, Servicios, Barberos y Galería** funcionan igual:

| Quiero… | Botón |
|---|---|
| Crear algo nuevo | **Añadir…**. Lo nuevo aparece primero y visible. |
| Cambiar texto, precio o foto | **Editar**, y luego **Guardar** |
| Quitarlo un tiempo sin perderlo | **Visible**, que pasa a «Oculto» |
| Cambiar el orden | **↑** y **↓** |
| Borrarlo para siempre | **Eliminar**. No se puede deshacer. |

Los cambios se publican al instante. Si dudas entre eliminar y ocultar, oculta. Una sección sin nada visible desaparece de la web, también del menú.

**Cargar ejemplos** aparece en las secciones vacías. Con la base real conectada, esos ejemplos quedan a la vista de los clientes de inmediato.

### Detalles por sección

- **Publicaciones.** Hay tres tipos: *Promoción*, *Novedad* y *Regalo de cumpleaños*. El regalo solo lo ve el cliente que cumple años ese día, dentro de su cuenta. Con «Mostrar desde» y «Mostrar hasta» la publicación aparece y desaparece sola; ambos días están incluidos.
- **Productos.**
  - Precio vacío muestra «Consultar».
  - «Precio anterior» sale tachado solo si es mayor que el actual.
  - Desmarca «Hay stock» para mostrar «Agotado».
  - Escribe la categoría siempre igual: «Cuidado» y «Cuidados» crean dos filtros.
- **Servicios.** Precio y duración en minutos. No llevan foto.
- **Barberos.** Si alguien falta, cambia **Disponible** a «No disponible»: sigue en la web, pero no se puede reservar con esa persona.
- **Galería.** Cada imagen necesita título y foto.

### Cortes e ingresos

En **Cortes** se anota cada trabajo terminado. Las reservas de WhatsApp no se cuentan solas: solo suma lo que se registra aquí.

1. Pulsa **Añadir corte**.
2. Elige el barbero y el tipo de corte (salen de Barberos y Servicios).
3. Revisa el precio cobrado y pulsa **Guardar**.

El administrador ve, por barbero, cuántos cortes hizo, de qué tipo y cuánto ingresó. Puede elegir hoy, esta semana, este mes, el mes pasado u otras fechas, filtrar por barbero, y descargar para Excel o imprimir.

- Si cambias el precio de un servicio, los cortes ya registrados conservan el suyo.
- Para corregir un corte, elimínalo y anótalo otra vez. Queda en la Auditoría.
- Son ingresos por cortes: no incluyen la venta de productos ni descuentan gastos o comisiones.

**Fotos:** usa JPG, PNG o WebP. El tamaño se reduce automáticamente.

## 4. Clientes

Cada cliente muestra su celular, su fecha de nacimiento, cuándo se registró y cuándo entró por última vez.

| Botón | Para qué sirve |
|---|---|
| **Editar** | Corregir el celular o la fecha de nacimiento, quitar las promociones o suspender la cuenta |
| **Restablecer PIN** | Dar un PIN nuevo a quien olvidó el suyo |
| **Eliminar** | Borrar la cuenta y sus datos. No se puede deshacer. |

Para **suspender** una cuenta, pulsa **Editar** y desmarca «Puede entrar a su cuenta». Se cierran sus sesiones y deja de recibir mensajes desde el panel. Márcalo otra vez para reactivarla.

Puedes filtrar por quienes cumplen años hoy, este mes, aceptan promociones, están suspendidos o todos, y buscar por celular. Cada consulta queda anotada en la Auditoría.

**Enviar un saludo o una promoción:**

1. Elige el filtro.
2. Elige una plantilla y ajusta el mensaje.
3. Pulsa **Enviar WhatsApp** en cada cliente. Se abre el chat con el texto escrito; falta pulsar enviar.

**Enviar a muchos clientes seguidos:**

1. Elige el filtro (por ejemplo, «Aceptan promociones»), la plantilla y revisa el mensaje.
2. Pulsa **Enviar en cadena** y luego **Empezar**.
3. Pulsa **Abrir WhatsApp**, envía el mensaje y vuelve al panel: ya estará listo el siguiente cliente. También puedes saltar a alguien, volver al anterior o terminar.

- Si lo dejas a medias, al volver con **el mismo mensaje** continúa con quienes faltan. Lo recuerda 30 días y solo en ese navegador.
- «Abierto ✓» indica que se abrió el chat; el panel no puede saber si pulsaste enviar.
- Solo se puede escribir desde el panel a quienes aceptaron promociones.
- El saludo de cumpleaños menciona un regalo. Asegúrate de tener visible una publicación de tipo *Regalo de cumpleaños*.

**Si un cliente olvidó su PIN:**

1. Comprueba que te escribe desde el mismo celular de su cuenta.
2. Búscalo en Clientes y pulsa **Restablecer PIN**.
3. Pulsa **Enviar por WhatsApp**: el mensaje va al celular de la cuenta. Nunca envíes el PIN a otro número.

El PIN nuevo se muestra una sola vez. El cliente puede cambiarlo en «Mi cuenta». Queda anotado en la Auditoría, sin el PIN.

**Si un cliente se equivocó en sus datos**, corrígelos con **Editar**. Antes de cambiar un celular, comprueba que la cuenta es de quien te escribe. Si pide que borres sus datos, usa **Eliminar**. Las cuentas que pasan 24 meses sin entrar se borran solas.

## 5. Configuración

Aquí se cambian el logo, el contacto, los horarios, la portada, el texto sobre la barbería y las redes. Pulsa **Guardar cambios** al final.

- **WhatsApp:** solo el número, sin el 51. El código de país va en su propio campo.
- **Dirección:** incluye distrito y ciudad para que el mapa la encuentre.
- **Redes:** pega el enlace completo, empezando por `https://`.
- **Horarios:** desmarca «Abierto» para cerrar un día. La hora de cierre debe ser del mismo día; no se admite cerrar después de medianoche.
- **Feriados:** no hay calendario. Desmarca ese día de la semana y vuelve a marcarlo después.

### Colaboradores

Solo los ve el administrador.

- **Añadir colaborador:** nombre, correo y una contraseña de 10 caracteres o más. Entrégasela por un medio privado; no se envía ningún correo.
- **Editar:** cambia sus datos o su contraseña. Desmarca «Puede entrar al panel» para quitarle el acceso sin borrarlo; pierde los permisos de inmediato.
- **Eliminar:** borra su usuario. Sus cambios siguen en la Auditoría.

Crea un usuario por persona. Si comparten uno, la auditoría no puede distinguir quién hizo cada cambio.

### Auditoría

Muestra quién creó, modificó o eliminó algo, cuándo, y el valor anterior y el nuevo. Se filtra por fechas, usuario, acción y sección. **Descargar para Excel** e **Imprimir o guardar PDF** usan los filtros elegidos.

- Registra cambios desde el 26 de diciembre de 2026.
- Nadie puede editarla ni borrarla desde el panel.
- Anota cada vez que un administrador consulta la lista de clientes. No registra entradas al panel ni registros de clientes. Al eliminar un cliente solo guarda los 3 últimos números de su celular.

## 6. Rutina recomendada

| Cuándo | Qué hacer |
|---|---|
| Cada día | Responder WhatsApp, marcar barberos disponibles y agotados, saludar a los que cumplen años |
| Cada semana | Revisar precios, stock y promociones vencidas |
| Cada mes | Renovar la galería y hacer una reserva y un pedido de prueba desde un celular |

## 7. Problemas frecuentes

| Problema | Solución |
|---|---|
| Cambié algo y los clientes no lo ven | Mira si el panel dice «Modo demo». Si no, revisa que esté «Visible» y dentro de sus fechas, y recarga la página. |
| «La barbería aún no configuró su número de WhatsApp» | Complétalo en Configuración. |
| Un barbero no sale al reservar | Está «No disponible» u oculto. |
| Un cliente ve «Demasiados intentos» | Debe esperar 15 minutos. Se permiten 5 intentos por celular y 15 por conexión en ese tiempo; quienes usan el mismo wifi comparten el límite. |
| Un cliente no puede entrar | Búscalo en Clientes y compara su celular. Si olvidó su PIN, restablécelo ([sección 4](#4-clientes)). |
| «El modo demo se quedó sin espacio» | El navegador no admite más fotos. Se resuelve al conectar la base real. |
| «No se pudo cargar la información» | Revisa internet. Si continúa, avisa a la persona de mantenimiento: la base puede estar pausada. |
| Perdí el celular con la aplicación de códigos | Pide ayuda a mantenimiento ([sección 12](#12-administradores)). |
| Olvidé la contraseña del panel | El panel no permite recuperarla. Pide ayuda a mantenimiento ([sección 12](#12-administradores)). |

---

# Parte 2. Mantenimiento

## 8. Cómo está hecho

Es una web estática en HTML, CSS y JavaScript, sin compilación ni dependencias que instalar. GitHub Pages sirve los archivos y Supabase guarda los datos, las imágenes y las cuentas.

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `assets/js/site.js`, `assets/css/site.css` | Web del cliente |
| `admin.html`, `assets/js/admin.js`, `assets/css/admin.css` | Panel |
| `assets/js/config.js` | Conexión con Supabase y zona horaria |
| `assets/js/db.js` | Lectura y guardado de datos, modo demo, ejemplos y valores por defecto |
| `assets/vendor/supabase.js` | Biblioteca de Supabase, versión 2.121.0. No editar a mano. |
| `assets/img/` | Logo, icono e imágenes de ejemplo |
| `supabase/schema.sql` | Tablas, funciones y permisos de la base |
| `supabase/functions/staff/index.ts` | Función del servidor que crea, modifica y elimina colaboradores |
| `supabase/functions/cliente/index.ts` | Función del servidor con la que los clientes se registran y entran |
| `privacidad.html` | Política de privacidad |
| `.vscode/` | Servidor local y arranque en Chrome |
| `.nojekyll` | Hace que GitHub Pages publique los archivos sin procesarlos |

Si `supabaseUrl` o `supabaseKey` están vacíos, `db.js` usa el modo demo y guarda en el `localStorage` del navegador.

## 9. Pasar de modo demo a la base real

Los datos de la demo **no se trasladan**: hay que cargarlos de nuevo en el panel.

1. **Confirma que tienes un administrador** en la base ([sección 12](#12-administradores)).
2. En `assets/js/config.js`, copia los dos valores que aparecen en el comentario:

   ```js
   supabaseUrl: "https://bmrinblxdonpjkbekbbj.supabase.co",
   supabaseKey: "sb_publishable_…",   // la clave completa está en el comentario
   ```

3. Prueba en tu equipo ([sección 10](#10-trabajar-en-tu-equipo)). `admin.html` debe pedir correo y contraseña, y no mostrar el aviso de demo.
4. Completa Configuración y carga el contenido real.
5. Publica ([sección 11](#11-publicar-y-deshacer-cambios)).
6. Desde un celular, comprueba una reserva, un pedido y el registro de un cliente. Luego elimina la cuenta de prueba.

**Para volver a la demo**, deja ambos valores en `""` y publica. La base real no se borra.

**Para empezar con otro proyecto de Supabase**, ejecuta todo `supabase/schema.sql` en **SQL Editor**, publica las funciones `staff` y `cliente` en **Edge Functions** con el contenido de sus archivos y la opción **Verify JWT** desactivada (`staff` comprueba por sí misma que quien llama es administrador, y `cliente` es pública con límites de uso), crea el administrador y usa la URL y la clave *publishable* del proyecto nuevo.

> La clave *publishable* puede estar en la web: los permisos de la base limitan lo que permite hacer. La clave `secret` o `service_role` da acceso total y **nunca** debe ponerse en estos archivos.

## 10. Trabajar en tu equipo

Necesitas Python y, para el arranque automático, VS Code con Chrome.

- **En VS Code:** abre la carpeta, pulsa **F5** y elige la web o el panel.
- **Desde una terminal**, dentro de la carpeta:

  ```
  python -m http.server 8080 --bind 127.0.0.1
  ```

  Abre `http://localhost:8080` o `http://localhost:8080/admin.html`.

Si `config.js` tiene la conexión real, **lo que cambies desde tu equipo también cambia la web pública**.

Para reiniciar la demo, abre la consola del navegador (F12) y ejecuta:

```js
localStorage.removeItem("cuares_demo"); localStorage.removeItem("cuares_token"); location.reload();
```

## 11. Publicar y deshacer cambios

El contenido del panel no necesita este proceso; solo los cambios en archivos.

```
git status
git add ARCHIVO
git commit -m "Describe el cambio"
git push
```

GitHub Pages actualiza la web a partir de la rama `main`. Los navegadores pueden conservar la versión anterior unos 10 minutos; con **Ctrl + F5** se fuerza la recarga.

Para deshacer el último commit ya publicado sin perder el historial:

```
git revert HEAD
git push
```

El repositorio es público, al igual que todo lo que se suba, incluidos este manual y `schema.sql`. No subas contraseñas, claves secretas ni copias con datos de clientes.

## 12. Administradores

Se gestionan en el panel de Supabase. Los colaboradores se gestionan en `admin.html`.

**Añadir uno**

1. **Authentication > Users > Add user**: correo y contraseña fuerte. Déjalo como usuario confirmado.
2. En **SQL Editor**:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'CORREO@ejemplo.com'
   on conflict do nothing;
   ```

**Ver quiénes son**

```sql
select u.email from public.admins a join auth.users u on u.id = a.user_id;
```

**Quitar uno:** elimina el usuario en **Authentication > Users**. Pierde también el permiso.

**Celular perdido (verificación en dos pasos):** ejecuta esto y, al entrar de nuevo, el panel mostrará un QR nuevo. Hazlo solo si confirmaste en persona quién lo pide.

```sql
delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'CORREO@ejemplo.com');
```

Un administrador nuevo debe entrar y vincular su aplicación cuanto antes: hasta entonces, su contraseña bastaría para que otra persona vinculara la suya.

**Contraseña olvidada:** elimina ese usuario, créalo otra vez con una contraseña nueva y repite el paso 2. El contenido de la web no se pierde.

**Pendiente:** desactiva el registro de usuarios nuevos en la configuración de Authentication. Hoy está activado y la web no lo necesita: los clientes usan un sistema aparte. Quien se registre por esa vía no obtiene permisos de administrador.

## 13. Base de datos

| Tabla | Contenido |
|---|---|
| `settings` | Configuración, en una sola fila |
| `posts`, `products`, `services`, `barbers`, `gallery` | Contenido de la web |
| `customers` | Clientes. Dato personal: solo la leen los administradores. |
| `customer_sessions` | Sesiones de clientes; duran 90 días |
| `rate_hits` | Uso reciente, para los límites. La IP se guarda como huella cifrada y se borra en un máximo de dos días. |
| `admins` | Administradores |
| `collaborators` | Colaboradores y si tienen acceso |
| `cuts` | Cortes realizados: fecha, barbero, tipo y precio cobrado |
| `audit_log` | Historial de cambios. La web solo puede leerlo, y solo un administrador. |
| `site_version` | Avisa a las páginas abiertas de que hay cambios |

Las imágenes subidas están en **Storage**, en `media`, y son públicas para quien tenga el enlace.

**Desbloquear a un cliente sin esperar:**

```sql
delete from public.rate_hits where key like '%phone%9XXXXXXXX';
```

`schema.sql` se puede ejecutar más de una vez sin perder datos. Ojo: no añade columnas nuevas a tablas que ya existen; para eso hace falta un `alter table`.

### Pausa por inactividad

En el plan gratuito, Supabase pausa los proyectos con poca actividad durante 7 días. Avisa por correo alrededor de una semana antes. Si ocurre, entra a Supabase, abre el proyecto y pulsa **Resume project**; se puede hacer hasta un año después de la pausa. Los planes de pago no se pausan. [Documentación de Supabase](https://supabase.com/docs/guides/platform/free-project-pausing)

### Copias de seguridad

El código ya tiene historial en GitHub, pero **los datos no están ahí**. Una vez por semana, y antes de cualquier cambio en la base:

1. En **Table Editor**, exporta a CSV `settings`, `customers`, `cuts`, `audit_log` y las cinco tablas de contenido.
2. Descarga las imágenes de **Storage > media**.
3. Guarda todo en un lugar privado, fuera de la carpeta del proyecto. El archivo de clientes contiene datos personales: ponle contraseña y borra las copias de más de 90 días.

## 14. Cambios comunes en el código

| Cambio | Dónde |
|---|---|
| Colores | Variables de `:root` al inicio de `site.css` (web) y de `admin.css` (panel) |
| Tipografías | Enlace de Google Fonts en `index.html` y `admin.html`, y los dos CSS |
| Título y descripción para buscadores | `<title>` y `description` en `index.html`; el título también se genera en `render()`, en `site.js` |
| Icono de la pestaña | `assets/img/icono.png` |
| Textos de los mensajes de WhatsApp | `site.js`: `book()`, `showCart()` y los demás usos de `openWa()`; saludo a clientes en `customers()`, en `admin.js` |
| Intervalo de las horas de reserva | `t += 30` en `book()`, en `site.js` |
| Campos de los formularios del panel | `TABS` en `admin.js`. Un campo nuevo necesita también su columna en la base. |
| Ejemplos y valores por defecto | `SAMPLES` y `DEFAULTS` en `db.js` |
| Zona horaria | `config.js` **y** `today_local()` en la base |
| Formato de celular (otro país) | `readPhone()` en `site.js`, la función `cliente` y la tabla `customers` |
| Límites de intentos | `LIMITS` en la función `cliente`; vuelve a publicarla |
| Edad mínima | `isAdult()` en `db.js`, y `customer_create` en la base |

**Actualizar la biblioteca de Supabase:** solo si hay un motivo de seguridad o un fallo. Reemplaza `assets/vendor/supabase.js` por el archivo para navegador (UMD) de `@supabase/supabase-js` versión 2. Prueba inicio de sesión, guardado, subida de imágenes y registro antes de publicar.

## 15. Diagnóstico técnico

1. Abre la web y pulsa **F12 > Console**: los errores de Supabase aparecen ahí con detalle.
2. Revisa en Supabase que el proyecto esté activo y consulta sus registros (**Logs**).

| Síntoma | Causa probable |
|---|---|
| La web no carga datos | Proyecto pausado, o URL o clave incorrectas en `config.js` |
| «Esta cuenta no tiene acceso al panel o está desactivada» | El usuario no está en `admins` ni es un colaborador activo |
| No se puede guardar un colaborador | Revisa los registros de la función `staff` en **Edge Functions** |
| «Correo o contraseña incorrectos» con datos correctos | El usuario no está confirmado en Authentication |
| No se guarda un cambio en el panel | Sesión caducada o falta de permiso: cierra sesión y entra de nuevo |
| No se sube una imagen | Falta el espacio `media` o supera 5 MB tras reducirse |
| La web no se actualiza sola | `site_version` no está en la publicación `supabase_realtime`; vuelve a ejecutar `schema.sql` |
| Subí un archivo y sigo viendo el anterior | Caché: espera 10 minutos o usa Ctrl + F5 |

## 16. Lista de mantenimiento

**Cada semana**
- [ ] Copia de seguridad de datos e imágenes.

**Cada mes**
- [ ] Probar reserva, pedido, registro de cliente y entrada al panel.
- [ ] Revisar avisos por correo de Supabase y GitHub.

**Cada seis meses**
- [ ] Revisar quiénes son administradores y quitar a quienes ya no deban entrar.
- [ ] Comprobar los accesos a las cuentas de GitHub y Supabase, y activar la verificación en dos pasos.
- [ ] Confirmar que se borraron las cuentas de quienes lo pidieron y revisar la política de privacidad.

## 17. Acceso de clientes con PIN

Los clientes entran con su celular y un PIN de 6 números. No se envían mensajes ni hay costo por usarlo.

- **PIN guardado:** la base solo tiene una huella (bcrypt). Nadie puede ver el PIN de un cliente, tampoco el administrador.
- **PIN rechazados:** los muy fáciles (`111111`, `123456`) y la fecha de nacimiento. Se cambia en `pin_problem()`, en la base.
- **Límites:** 5 intentos por celular y 15 por conexión cada 15 minutos, con topes diarios. Se cambian en `LIMITS`, en la función `cliente`.
- **El celular no está comprobado.** Alguien podría registrar un número ajeno. Si su dueño lo reclama escribiendo **desde ese mismo número**, restablece el PIN o elimina la cuenta.

## 18. Reglas de uso de la información

- **Accesos:** una cuenta por persona, sin compartir contraseñas. Quita el acceso el mismo día que alguien se va.
- **Clientes:** no copies la lista a celulares, grupos de WhatsApp ni correos. Úsala solo para atender la cuenta o enviar promociones a quien las aceptó.
- **DNI:** no lo pidas ni lo anotes.
- **Solicitudes de clientes:** responde a quien pida ver, corregir o borrar sus datos. Comprueba que escribe desde el celular de la cuenta y anota la fecha.
- **Incidente** (contraseña robada, copia perdida, acceso extraño): cambia las contraseñas, quita el acceso afectado, revisa la Auditoría, anota qué pasó y consulta de inmediato si debes avisar a los clientes y a la Autoridad Nacional de Protección de Datos Personales. El plazo de referencia es de 48 horas.
