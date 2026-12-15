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

## Publicarla en Vercel
Las keys no están en el repositorio; Vercel genera `config.js` al publicar usando variables de entorno.
1. En Vercel, abre tu proyecto > *Settings > Environment Variables* y agrega:
   - `SUPABASE_URL` = tu Project URL (ej. `https://xxxx.supabase.co`)
   - `SUPABASE_ANON_KEY` = tu anon / publishable key
   Márcalas para *Production*, *Preview* y *Development*.
2. Sube los cambios a GitHub (`git push`); Vercel vuelve a publicar solo. Si ya estaban subidos, ve a *Deployments*, abre el último y elige *Redeploy*.
3. En Supabase, *Authentication > URL Configuration*, pon la URL de Vercel como *Site URL* para que los correos de confirmación apunten ahí.

`vercel.json` le dice a Vercel que corra `node build.mjs` y publique la carpeta `dist/`.
La anon key siempre queda visible en el navegador de quien use la app; es normal, la protección real son las políticas RLS de `schema.sql`.

## Archivos
- `index.html`, `styles.css`, `app.js`: la app.
- `config.example.js`: plantilla de configuración. Tu `config.js` real queda fuera del repositorio.
- `.gitignore`: evita subir `config.js` y `dist/`.
- `build.mjs` y `vercel.json`: generan `config.js` en Vercel a partir de variables de entorno.
- `schema.sql`: tabla `reminders` con seguridad por usuario (RLS).
