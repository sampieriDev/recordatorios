// Build para Vercel (o cualquier hosting): copia la app a dist/ y genera
// dist/config.js con las variables de entorno SUPABASE_URL y SUPABASE_ANON_KEY.
// Así las keys nunca están en el repositorio.
import { mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error("Faltan las variables de entorno SUPABASE_URL y/o SUPABASE_ANON_KEY.");
  process.exit(1);
}

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const f of ["index.html", "styles.css", "app.js"]) copyFileSync(f, `dist/${f}`);
writeFileSync(
  "dist/config.js",
  `export const SUPABASE_URL = ${JSON.stringify(url.trim())};\n` +
  `export const SUPABASE_ANON_KEY = ${JSON.stringify(key.trim())};\n`
);
console.log("dist/ listo con config.js generado desde las variables de entorno.");
