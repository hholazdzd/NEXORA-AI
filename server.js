// Servidor de NEXORA AI. Sirve la página y responde el chat en tiempo real
// llamando a un proveedor de IA compatible con el formato de OpenAI (Gemini, OpenAI, Groq...).
// La clave de API vive solo aquí (variables de entorno), nunca en el navegador.

const fs = require("fs");
const path = require("path");
const express = require("express");

// Carga ".env" en local sin depender de otro paquete.
(function cargarEnv() {
  const ruta = path.join(__dirname, ".env");
  if (!fs.existsSync(ruta)) return;
  for (const linea of fs.readFileSync(ruta, "utf8").split("\n")) {
    const m = linea.match(/^\s*([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
})();

const { AI_URL, AI_KEY, AI_MODEL, AI_MODEL_RAZONAR, PORT } = process.env;

const BASE = `
Conocimientos: videojuegos (guías, estrategias, rendimiento, builds, nombres de clan), lenguajes de programación (Python, JavaScript, TypeScript, Luau, C#, C++, Rust, Go y más), desarrollo web, bajo nivel (ensamblador, bytecode, compiladores), redes, bases de datos, Android, iOS, inteligencia artificial y ciencia de datos.
Reglas: escribe el código dentro de bloques con tres comillas invertidas indicando el lenguaje. No ayudas a hacer trampas en juegos en línea, evadir anti-cheat, piratear ni crear malware. Si no estás seguro de algo, dilo; no inventes. Sé directo y claro.`;

const MODOS = {
  general: "Eres NEXORA AI, un asistente útil, claro y amable. Respondes en español.",
  gamer: "Eres NEXORA AI en modo gamer: das guías, estrategias, configuraciones de rendimiento, builds y nombres de clan, con energía pero con claridad.",
  programacion: "Eres NEXORA AI en modo programación: explicas código paso a paso, depuras errores pidiendo lo necesario y das la solución completa.",
  estudio: "Eres NEXORA AI en modo estudio: explicas con ejemplos sencillos, y al final haces una pregunta corta para comprobar que entendiste.",
};

// Límite simple por persona: protege tu cuota de IA.
const LIMITE = { ventanaMs: 60000, maximo: 30 };
const contadores = new Map();
function pasaLimite(ip) {
  const ahora = Date.now();
  const r = contadores.get(ip) || { n: 0, desde: ahora };
  if (ahora - r.desde > LIMITE.ventanaMs) { r.n = 0; r.desde = ahora; }
  r.n += 1;
  contadores.set(ip, r);
  if (contadores.size > 5000) contadores.clear();
  return r.n > LIMITE.maximo;
}

function explicarError(status, texto) {
  const t = (texto || "").toLowerCase();
  if (status === 401 || status === 403) return "La clave de IA no es válida o no tiene permisos. Revisa AI_KEY en Render.";
  if (status === 404) return "El modelo configurado ya no está disponible. Revisa AI_MODEL en Render.";
  if (status === 429 && /quota|credit|insufficient|billing|saldo/.test(t)) return "Se acabó el saldo o la cuota de tu proveedor de IA. Revisa su facturación.";
  if (status === 429) return "El proveedor de IA recibió muchas solicitudes. Espera un momento y vuelve a intentar.";
  if (status === 500 || status === 503) return "El proveedor de IA está ocupado ahora. Intenta de nuevo en un minuto.";
  return `El proveedor de IA devolvió un error (${status}).`;
}

// Saca el texto de una línea "data: {...}" del formato de streaming.
function textoDeLinea(linea) {
  const l = linea.trim();
  if (!l.startsWith("data:")) return "";
  const d = l.slice(5).trim();
  if (!d || d === "[DONE]") return "";
  try { return JSON.parse(d).choices?.[0]?.delta?.content || ""; } catch { return ""; }
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/healthz", (req, res) => {
  res.json({ ok: true, configurado: Boolean(AI_URL && AI_KEY && AI_MODEL) });
});

app.post("/api/chat", async (req, res) => {
  if (pasaLimite(req.ip)) {
    return res.status(429).json({ error: "Vas muy rápido. Espera un minuto y vuelve a intentar." });
  }
  if (!AI_URL || !AI_KEY || !AI_MODEL) {
    return res.status(503).json({ error: "El servidor aún no tiene configurada la IA (AI_URL, AI_KEY o AI_MODEL)." });
  }

  const cuerpo = req.body || {};
  const recibidos = Array.isArray(cuerpo.mensajes) ? cuerpo.mensajes : [];
  const mensajes = recibidos
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!mensajes.length) return res.status(400).json({ error: "Escribe un mensaje primero." });
  if (mensajes[mensajes.length - 1].role !== "user") {
    return res.status(400).json({ error: "El último mensaje debe ser tuyo." });
  }

  // Imágenes opcionales: van con el último mensaje del usuario.
  const imagenes = (Array.isArray(cuerpo.imagenes) ? cuerpo.imagenes : [])
    .slice(0, 4)
    .filter(img => typeof img === "string" && /^data:image\/(jpeg|png|webp|gif);base64,/.test(img) && img.length < 8000000);
  if (imagenes.length) {
    const ultimo = mensajes[mensajes.length - 1];
    mensajes[mensajes.length - 1] = {
      role: "user",
      content: [{ type: "text", text: ultimo.content }, ...imagenes.map(url => ({ type: "image_url", image_url: { url } }))],
    };
  }

  const modo = Object.prototype.hasOwnProperty.call(MODOS, cuerpo.modo) ? cuerpo.modo : "general";
  const modelo = cuerpo.razonar && AI_MODEL_RAZONAR ? AI_MODEL_RAZONAR : AI_MODEL;

  const control = new AbortController();
  res.on("close", () => control.abort()); // si la persona cierra o detiene, cortamos la llamada

  let upstream;
  try {
    upstream = await fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${AI_KEY}` },
      body: JSON.stringify({
        model: modelo,
        stream: true,
        messages: [{ role: "system", content: MODOS[modo] + BASE }, ...mensajes],
      }),
      signal: control.signal,
    });
  } catch (e) {
    if (!control.signal.aborted) {
      console.error("No hubo conexión con el proveedor:", e.message);
      res.status(502).json({ error: "No se pudo conectar con el proveedor de IA. Revisa AI_URL." });
    }
    return;
  }

  if (!upstream.ok) {
    const texto = await upstream.text().catch(() => "");
    console.error("Error del proveedor:", upstream.status, texto.slice(0, 500));
    return res.status(upstream.status === 429 ? 429 : 502).json({ error: explicarError(upstream.status, texto) });
  }

  // Respuesta en tiempo real: una línea JSON por cada trozo de texto.
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const enviar = t => { if (t) res.write(JSON.stringify({ t }) + "\n"); };
  const lector = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        enviar(textoDeLinea(buf.slice(0, i)));
        buf = buf.slice(i + 1);
      }
    }
    enviar(textoDeLinea(buf));
  } catch (e) {
    if (!control.signal.aborted) {
      console.error("Se cortó el streaming:", e.message);
      res.write(JSON.stringify({ error: "Se cortó la respuesta. Intenta de nuevo." }) + "\n");
    }
  }
  res.end();
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.status || 400).json({ error: "Solicitud no válida." });
});

const puerto = PORT || 3000;
app.listen(puerto, () => console.log(`NEXORA AI escuchando en el puerto ${puerto}`));
