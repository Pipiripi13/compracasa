// Compras de casa — API (Netlify Functions + Netlify Blobs + Web Push)
import { getStore } from "@netlify/blobs";
import webpush from "web-push";

const DEFAULT_ITEMS = [
  { id: "papas", name: "Papas", desc: "", icon: "papa", cat: "carbo", order: 1 },
  { id: "chocolate", name: "Chocolate Negro 70% Sin Azúcar Valor Tableta", desc: "100 g", img: "img/chocolate.jpg", cat: "dulce", order: 3 },
  { id: "vitalin", name: "Desinfectante Frutas y Vegetales Vitalin", desc: "150 cm³", img: "img/vitalin.jpg", cat: "limpieza", order: 7 },
  { id: "pechuga-bandeja", name: "Filete de Pechuga Bandeja Mr. Pollo", desc: "Al peso", img: "img/pechuga-bandeja.jpg", cat: "proteina", order: 8 },
  { id: "aguacate", name: "Aguacate Fuerte a granel", desc: "Al peso", img: "img/aguacate.jpg", cat: "verdura", order: 9 },
  { id: "hueso", name: "Hueso Carnudo de Res Supercarnes", desc: "Al peso", img: "img/hueso.jpg", cat: "proteina", order: 10 },
  { id: "brocoli", name: "Brócoli Fresco", desc: "Al peso", img: "img/brocoli.jpg", cat: "verdura", order: 11 },
  { id: "camaron", name: "Camarón Grande Pelado y Desvenado Real", desc: "454 g", img: "img/camaron.jpg", cat: "proteina", order: 12 },
  { id: "uva", name: "Uva Verde Fresca Supermaxi", desc: "Al peso", img: "img/uva.jpg", cat: "fruta", order: 13 },
  { id: "yogurt-850", name: "Yogurt Griego Natural Descremado Ultrafiltrado Kaarù", desc: "850 g", img: "img/yogurt-850.jpg", cat: "proteina", order: 14 },
  { id: "camote-amarillo", name: "Camote Amarillo Arenas", desc: "1 kg", img: "img/camote-amarillo.jpg", cat: "carbo", order: 17 },
  { id: "mermelada", name: "Mermelada de Fresa Sin Azúcar Helios", desc: "280 g", img: "img/mermelada.jpg", cat: "dulce", order: 18 },
  { id: "huevos", name: "Huevos Grandes Supermaxi", desc: "30 unidades", img: "img/huevos.jpg", cat: "proteina", order: 21 },
  { id: "galletas", name: "Galletas de Arroz Sin Gluten Sin Azúcar Dr. Müller", desc: "110 g", img: "img/galletas.jpg", cat: "carbo", order: 22 },
  { id: "frutilla", name: "Frutilla Gruesa La Fresita Tarrina", desc: "500 g", img: "img/frutilla.jpg", cat: "fruta", order: 23 },
  { id: "molida-agropesa", name: "Carne Molida Tipo I Super 3-4% Res Agropesa", desc: "Al peso", img: "img/molida-agropesa.jpg", cat: "proteina", order: 24 },
  { id: "comida-lisa", name: "Comida Lisa", desc: "Royal Canin Hypoallergenic", img: "img/comida-lisa.jpg", cat: "mascota", order: 26 },
].map((i) => ({ needed: false, requestedAt: null, ...i }));

const CATS = ["proteina", "carbo", "verdura", "fruta", "dulce", "limpieza", "mascota"];
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const store = () => getStore({ name: "compras", consistency: "strong" });
async function loadItems(s) {
  const items = await s.get("items", { type: "json" });
  return Array.isArray(items) ? items : structuredClone(DEFAULT_ITEMS);
}
const saveItems = (s, items) => s.setJSON("items", items);

function pinOk(pin) {
  const real = process.env.ADMIN_PIN;
  return !!real && typeof pin === "string" && pin === real;
}

function pushReady() {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subj } = process.env;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subj || "mailto:admin@example.com", pub, priv);
  return true;
}

async function sendPush(s, payload) {
  if (!pushReady()) return { sent: 0, error: "Faltan las claves VAPID en Netlify" };
  const subs = (await s.get("subs", { type: "json" })) || [];
  const keep = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 60 * 60 * 12, urgency: "high" });
        sent++;
        keep.push(sub);
      } catch (e) {
        if (e.statusCode !== 404 && e.statusCode !== 410) keep.push(sub); // 404/410 = suscripción vencida
      }
    })
  );
  if (keep.length !== subs.length) await s.setJSON("subs", keep);
  return { sent };
}

export default async (req) => {
  const route = new URL(req.url).pathname.replace(/^\/api\/?/, "");
  const s = store();
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

  try {
    if (req.method === "GET" && route === "items") return json({ items: await loadItems(s) });
    if (req.method === "GET" && route === "config") return json({ vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "" });
    if (req.method !== "POST") return json({ error: "No encontrado" }, 404);

    if (route === "toggle") {
      const items = await loadItems(s);
      const it = items.find((i) => i.id === body.id);
      if (!it) return json({ error: "Producto no encontrado" }, 404);
      it.needed = !it.needed;
      it.requestedAt = it.needed ? Date.now() : null;
      await saveItems(s, items);
      if (it.needed) {
        const pend = items.filter((i) => i.needed).length;
        await sendPush(s, {
          title: "Hay que comprar: " + it.name,
          body: pend > 1 ? `Tienes ${pend} productos pendientes` : "Toca para ver la lista",
          tag: "compras",
          url: "/#lista",
        });
      }
      return json({ items });
    }

    if (route === "buy") {
      const items = await loadItems(s);
      for (const i of items) {
        if (body.all ? i.needed : i.id === body.id) Object.assign(i, { needed: false, requestedAt: null, boughtAt: Date.now() });
      }
      await saveItems(s, items);
      return json({ items });
    }

    if (route === "check-pin") return json({ ok: pinOk(body.pin) }, pinOk(body.pin) ? 200 : 401);

    // --- Solo dueño (requieren ADMIN_PIN) ---
    if (!pinOk(body.pin)) return json({ error: "Clave incorrecta" }, 401);

    if (route === "add") {
      const name = String(body.name || "").trim().slice(0, 60);
      if (!name) return json({ error: "Falta el nombre" }, 400);
      const items = await loadItems(s);
      const id = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + "-" + Date.now().toString(36);
      items.push({
        id, name,
        desc: String(body.desc || "").trim().slice(0, 80),
        cat: CATS.includes(body.cat) ? body.cat : "carbo",
        icon: ["papa", "pollo", "bolsa"].includes(body.icon) ? body.icon : "bolsa",
        order: Date.now(), needed: false, requestedAt: null,
      });
      await saveItems(s, items);
      return json({ items });
    }

    if (route === "delete") {
      const items = (await loadItems(s)).filter((i) => i.id !== body.id);
      await saveItems(s, items);
      return json({ items });
    }

    if (route === "subscribe") {
      const sub = body.subscription;
      if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://")) return json({ error: "Suscripción inválida" }, 400);
      const subs = ((await s.get("subs", { type: "json" })) || []).filter((x) => x.endpoint !== sub.endpoint);
      subs.push(sub);
      await s.setJSON("subs", subs);
      return json({ ok: true, devices: subs.length });
    }

    if (route === "test") {
      const r = await sendPush(s, { title: "Compras de casa", body: "¡Las notificaciones funcionan! 🛒", tag: "prueba", url: "/#lista" });
      return json(r);
    }

    return json({ error: "No encontrado" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "Error del servidor" }, 500);
  }
};

export const config = { path: "/api/*" };
