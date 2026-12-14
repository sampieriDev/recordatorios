import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// config.js no se sube al repositorio (.gitignore). Se crea copiando config.example.js.
let SUPABASE_URL = "", SUPABASE_ANON_KEY = "";
try {
  ({ SUPABASE_URL, SUPABASE_ANON_KEY } = await import("./config.js"));
} catch {
  // falta config.js: se muestra el aviso de abajo
}

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes("TU-PROYECTO") || SUPABASE_ANON_KEY.includes("TU-ANON-KEY")) {
  document.body.innerHTML =
    '<main class="auth"><div class="card auth-card"><h1>Falta configurar</h1>' +
    '<p class="muted">Copia <b>config.example.js</b> como <b>config.js</b> y pega la URL y la anon key de tu proyecto de Supabase.</p></div></main>';
  throw new Error("Configura config.js");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
const RECURRENCE_LABEL = { none: "", weekly: "Semanal", monthly: "Mensual", yearly: "Anual" };

let reminders = [];
let editingId = null;
let signUpMode = false;

/* ---------- Fechas (siempre en hora local, formato YYYY-MM-DD) ---------- */

function parseDate(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function daysUntil(str) {
  return Math.round((parseDate(str) - today()) / 86400000);
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

// Siguiente fecha de un recordatorio recurrente. Si el día no existe en el mes
// siguiente (ej. 31), usa el último día de ese mes.
export function nextDueDate(str, recurrence) {
  const d = parseDate(str);
  if (recurrence === "weekly") {
    d.setDate(d.getDate() + 7);
    return toDateStr(d);
  }
  const step = recurrence === "monthly" ? 1 : recurrence === "yearly" ? 12 : 0;
  if (!step) return str;
  const total = d.getMonth() + step;
  const year = d.getFullYear() + Math.floor(total / 12);
  const month = total % 12;
  const day = Math.min(d.getDate(), daysInMonth(year, month));
  return toDateStr(new Date(year, month, day));
}

function describeWhen(str) {
  const n = daysUntil(str);
  if (n === 0) return "Vence hoy";
  if (n === 1) return "Vence mañana";
  if (n === -1) return "Venció ayer";
  if (n < 0) return `Venció hace ${-n} días`;
  if (n <= 7) return `Vence en ${n} días`;
  return parseDate(str).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
}

function money(value) {
  return "$" + Number(value).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ---------- Autenticación ---------- */

function setAuthMode(isSignUp) {
  signUpMode = isSignUp;
  $("auth-submit").textContent = isSignUp ? "Crear cuenta" : "Entrar";
  $("auth-toggle-text").textContent = isSignUp ? "¿Ya tienes cuenta?" : "¿No tienes cuenta?";
  $("auth-toggle").textContent = isSignUp ? "Entrar" : "Crear cuenta";
  $("auth-password").autocomplete = isSignUp ? "new-password" : "current-password";
  $("auth-error").textContent = "";
}

$("auth-toggle").addEventListener("click", () => setAuthMode(!signUpMode));

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const btn = $("auth-submit");
  btn.disabled = true;
  $("auth-error").textContent = "";
  try {
    if (signUpMode) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        $("auth-error").textContent = "Revisa tu correo para confirmar la cuenta y luego entra.";
        setTimeout(() => setAuthMode(false), 0);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (err) {
    $("auth-error").textContent = translateAuthError(err);
  } finally {
    btn.disabled = false;
  }
});

function translateAuthError(err) {
  const msg = (err && err.message) || "";
  if (/invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/email not confirmed/i.test(msg)) return "Confirma tu correo antes de entrar.";
  if (/already registered/i.test(msg)) return "Ese correo ya tiene cuenta. Entra con tu contraseña.";
  if (/password/i.test(msg)) return "La contraseña debe tener al menos 6 caracteres.";
  return msg || "Algo salió mal. Intenta de nuevo.";
}

$("logout-btn").addEventListener("click", () => supabase.auth.signOut());

supabase.auth.onAuthStateChange((_event, session) => {
  const loggedIn = !!session;
  $("auth-view").classList.toggle("hidden", loggedIn);
  $("app-view").classList.toggle("hidden", !loggedIn);
  if (loggedIn) {
    loadReminders();
  } else {
    reminders = [];
    $("lists").replaceChildren();
  }
});

/* ---------- Datos ---------- */

async function loadReminders() {
  $("app-error").textContent = "";
  const { data, error } = await supabase
    .from("reminders")
    .select("*")
    .order("due_date", { ascending: true });
  if (error) {
    $("app-error").textContent = "No se pudieron cargar los recordatorios: " + error.message;
    return;
  }
  reminders = data;
  render();
  maybeNotify();
}

async function markPaid(r) {
  const update = { last_paid_at: new Date().toISOString() };
  if (r.recurrence === "none") {
    update.is_done = true;
  } else {
    update.due_date = nextDueDate(r.due_date, r.recurrence);
  }
  const { error } = await supabase.from("reminders").update(update).eq("id", r.id);
  if (error) $("app-error").textContent = error.message;
  await loadReminders();
}

async function reopen(r) {
  const { error } = await supabase.from("reminders").update({ is_done: false }).eq("id", r.id);
  if (error) $("app-error").textContent = error.message;
  await loadReminders();
}

/* ---------- Render ---------- */

function render() {
  const pending = reminders.filter((r) => !r.is_done);
  const done = reminders.filter((r) => r.is_done);

  const overdue = pending.filter((r) => daysUntil(r.due_date) < 0);
  const soon = pending.filter((r) => { const n = daysUntil(r.due_date); return n >= 0 && n <= 7; });
  const later = pending.filter((r) => daysUntil(r.due_date) > 7);

  // Resumen
  $("stat-overdue").textContent = overdue.length;
  $("stat-overdue").classList.toggle("has", overdue.length > 0);
  $("stat-soon").textContent = soon.length;
  const t = today();
  const monthTotal = pending
    .filter((r) => { const d = parseDate(r.due_date); return d.getFullYear() < t.getFullYear() || (d.getFullYear() === t.getFullYear() && d.getMonth() <= t.getMonth()); })
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  $("stat-month").textContent = money(monthTotal);

  const lists = $("lists");
  lists.replaceChildren();

  if (reminders.length === 0) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "Aún no tienes recordatorios. Agrega el primero, por ejemplo la renta.";
    lists.append(p);
    return;
  }

  if (overdue.length) lists.append(group("Vencidos", overdue, "overdue"));
  if (soon.length) lists.append(group("Próximos 7 días", soon, "soon"));
  if (later.length) lists.append(group("Más adelante", later, "later"));
  if (done.length) lists.append(group("Completados", done.slice().reverse(), "done", true));
}

function group(title, items, kind, collapsible = false) {
  const wrap = document.createElement(collapsible ? "details" : "section");
  wrap.className = "group";
  const heading = document.createElement(collapsible ? "summary" : "h3");
  heading.className = "group-title";
  heading.textContent = title + " ";
  const count = document.createElement("span");
  count.className = "count";
  count.textContent = `(${items.length})`;
  heading.append(count);
  wrap.append(heading);
  items.forEach((r) => wrap.append(itemEl(r, kind)));
  return wrap;
}

function itemEl(r, kind) {
  const el = document.createElement("div");
  el.className = `item ${kind}`;

  const main = document.createElement("div");
  main.className = "item-main";
  main.title = "Editar";
  main.addEventListener("click", () => openDialog(r));

  const title = document.createElement("div");
  title.className = "item-title";
  title.textContent = r.title;

  const meta = document.createElement("div");
  meta.className = "item-meta";
  const when = document.createElement("span");
  when.className = "when";
  when.textContent = r.is_done ? "Completado" : describeWhen(r.due_date);
  meta.append(when);
  if (RECURRENCE_LABEL[r.recurrence]) meta.append(tag("↻ " + RECURRENCE_LABEL[r.recurrence]));
  if (r.category) meta.append(tag(r.category));
  if (r.notes) {
    const n = document.createElement("span");
    n.textContent = r.notes;
    meta.append(n);
  }

  main.append(title, meta);
  el.append(main);

  if (r.amount != null) {
    const amt = document.createElement("span");
    amt.className = "item-amount";
    amt.textContent = money(r.amount);
    el.append(amt);
  }

  const btn = document.createElement("button");
  btn.className = "btn small" + (r.is_done ? "" : " primary");
  if (r.is_done) {
    btn.textContent = "Reabrir";
    btn.addEventListener("click", () => { btn.disabled = true; reopen(r); });
  } else {
    btn.textContent = r.recurrence === "none" ? "Hecho" : "Pagado";
    btn.title = r.recurrence === "none" ? "Marcar como hecho" : "Marcar pagado y pasar a la siguiente fecha";
    btn.addEventListener("click", () => { btn.disabled = true; markPaid(r); });
  }
  el.append(btn);
  return el;
}

function tag(text) {
  const s = document.createElement("span");
  s.className = "tag";
  s.textContent = text;
  return s;
}

/* ---------- Formulario ---------- */

const dialog = $("reminder-dialog");

function openDialog(r = null) {
  editingId = r ? r.id : null;
  $("dialog-title").textContent = r ? "Editar recordatorio" : "Nuevo recordatorio";
  $("f-title").value = r ? r.title : "";
  $("f-due").value = r ? r.due_date : toDateStr(today());
  $("f-amount").value = r && r.amount != null ? r.amount : "";
  $("f-recurrence").value = r ? r.recurrence : "monthly";
  $("f-category").value = r ? r.category || "" : "";
  $("f-notes").value = r ? r.notes || "" : "";
  $("delete-btn").classList.toggle("hidden", !r);
  $("form-error").textContent = "";
  dialog.showModal();
  $("f-title").focus();
}

$("new-btn").addEventListener("click", () => openDialog());
$("cancel-btn").addEventListener("click", () => dialog.close());

$("reminder-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const amountRaw = $("f-amount").value;
  const payload = {
    title: $("f-title").value.trim(),
    due_date: $("f-due").value,
    amount: amountRaw === "" ? null : Number(amountRaw),
    recurrence: $("f-recurrence").value,
    category: $("f-category").value.trim() || null,
    notes: $("f-notes").value.trim() || null,
  };
  if (!payload.title || !payload.due_date) {
    $("form-error").textContent = "Escribe un título y una fecha.";
    return;
  }
  $("save-btn").disabled = true;
  const query = editingId
    ? supabase.from("reminders").update(payload).eq("id", editingId)
    : supabase.from("reminders").insert(payload);
  const { error } = await query;
  $("save-btn").disabled = false;
  if (error) {
    $("form-error").textContent = error.message;
    return;
  }
  dialog.close();
  loadReminders();
});

$("delete-btn").addEventListener("click", async () => {
  if (!editingId) return;
  const btn = $("delete-btn");
  if (btn.dataset.confirm !== "1") {
    btn.dataset.confirm = "1";
    btn.textContent = "¿Seguro? Toca otra vez";
    setTimeout(() => { btn.dataset.confirm = ""; btn.textContent = "Eliminar"; }, 3000);
    return;
  }
  btn.dataset.confirm = "";
  btn.textContent = "Eliminar";
  const { error } = await supabase.from("reminders").delete().eq("id", editingId);
  if (error) {
    $("form-error").textContent = error.message;
    return;
  }
  dialog.close();
  loadReminders();
});

/* ---------- Avisos del navegador ---------- */

function updateNotifyButton() {
  const btn = $("notify-btn");
  if (!("Notification" in window)) { btn.classList.add("hidden"); return; }
  btn.textContent = Notification.permission === "granted" ? "🔔 Avisos activos" : "🔔 Activar avisos";
  btn.disabled = Notification.permission !== "default";
}

$("notify-btn").addEventListener("click", async () => {
  await Notification.requestPermission();
  updateNotifyButton();
  maybeNotify(true);
});

// Un aviso al día (cuando abres la app) con lo vencido y lo que vence hoy o mañana.
function maybeNotify(force = false) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const key = "recordatorios-last-notify";
  const stamp = toDateStr(today());
  if (!force && localStorage.getItem(key) === stamp) return;
  const urgent = reminders.filter((r) => !r.is_done && daysUntil(r.due_date) <= 1);
  if (!urgent.length) return;
  localStorage.setItem(key, stamp);
  new Notification("Recordatorios", {
    body: urgent.slice(0, 4).map((r) => `• ${r.title}: ${describeWhen(r.due_date)}`).join("\n") +
      (urgent.length > 4 ? `\n…y ${urgent.length - 4} más` : ""),
  });
}

updateNotifyButton();
// Revisa de nuevo cada hora si la pestaña se queda abierta (cambio de día, etc.)
setInterval(() => { if (reminders.length) { render(); maybeNotify(); } }, 60 * 60 * 1000);
