# Recordatorios

App web sencilla para tus recordatorios de pagos (renta, luz, internet, suscripciones...) usando Supabase.
No necesita instalar nada ni compilar: son archivos HTML, CSS y JS.

## Qué hace
- Entrar con correo y contraseña (cada quien ve solo sus recordatorios).
- Crear, editar y eliminar recordatorios con fecha, monto, categoría y notas.
- Recordatorios que se repiten cada semana, mes o año: al tocar **Pagado** pasan solos a la siguiente fecha.
- Agrupa en **Vencidos**, **Próximos 7 días**, **Más adelante** y **Completados**, y muestra el total por pagar del mes.
- Aviso opcional del navegador al abrir la app si algo vence hoy, mañana o ya venció.

## Configuración (5 minutos)
1. **Crear la tabla:** en Supabase abre *SQL Editor > New query*, pega el contenido de `schema.sql` y dale *Run*.
2. **Conectar la app:** copia `config.example.js` como `config.js`. En Supabase ve a *Project Settings > API* (o el botón *Connect*) y copia la *Project URL* y la *anon / publishable key* en `config.js`.
   `config.js` está en `.gitignore`, así que tus claves no se suben a GitHub. No uses la *service_role / secret key*.
3. **Correo de confirmación:** por defecto Supabase pide confirmar el correo al crear cuenta. Si la app es solo para ti, puedes desactivarlo en *Authentication > Sign In / Providers > Email > Confirm email*.
4. **Abrir la app:** desde la carpeta del proyecto corre un servidor local, por ejemplo:
   ```
   npx serve .
   ```
   o `python -m http.server 8000`, y abre la dirección que te muestre.

## Publicarla en internet (opcional)
Sube la carpeta a Netlify, Vercel, Cloudflare Pages o GitHub Pages (es un sitio estático). Como `config.js` no está en el repositorio, tendrás que agregarlo en el despliegue (por ejemplo, subiendo la carpeta a mano o generándolo en el build). Ten en cuenta que la anon key siempre queda visible en el navegador de quien use la app; es normal y está pensada para eso, la protección real son las políticas RLS de `schema.sql`.
Después, en Supabase *Authentication > URL Configuration*, pon la URL de tu sitio como *Site URL* para que los correos de confirmación apunten ahí.

## Archivos
- `index.html`, `styles.css`, `app.js`: la app.
- `config.example.js`: plantilla de configuración. Tu `config.js` real queda fuera del repositorio.
- `.gitignore`: evita subir `config.js`.
- `schema.sql`: tabla `reminders` con seguridad por usuario (RLS).
