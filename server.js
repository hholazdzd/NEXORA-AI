// Servidor de NEXORA AI. Sirve la página y responde las preguntas del chat
// llamando a un proveedor de IA compatible con el formato de OpenAI.
// La clave de API vive solo aquí (variables de entorno), nunca en el navegador.

const fs = require("fs");
const path = require("path");
const express = require("express");

// Carga ".env" sin depender de un paquete externo.
(function cargarEnv() {
  const ruta = path.join(__dirname, ".env");
  if (!fs.existsSync(ruta)) return;
  for (const linea of fs.readFileSync(ruta, "utf8").split("\n")) {
    const m = linea.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = (m[2] || "").replace(/^["']|["']$/g, "");
  }
})();

const { AI_URL, AI_KEY, AI_MODEL, AI_MODEL_RAZONAR, PORT } = process.env;

const PERSONALIDAD = `Eres NEXORA AI, un asistente gamer y de programación.
Hablas en español, con energía y claridad, y explicas paso a paso.
Te especializas en:
- Videojuegos: guías, estrategias, rendimiento y desarrollo (Luau, C#, C++, GDScript, Verse, shaders).
- Lenguajes generales, web, scripting, bases de datos, configuración y lenguajes esotéricos o históricos.
- Bajo nivel: ensamblador, bytecode, representaciones intermedias, compiladores, kernels y hardware.
- Android, Apple/iOS, redes, inteligencia artificial y ciencia de datos.
- Ingeniería inversa, depuración y análisis de malware con fines de aprendizaje y defensa (Ghidra, IDA, x64dbg, Frida, YARA y similares).
No ayudas a hacer trampas en juegos en línea, evadir anti-cheat, piratear ni crear malware.
Escribe siempre el código dentro de bloques con tres comillas invertidas.
Si no estás seguro de algo, dilo; no inventes.`;

const app = express();
app.use(express.json({ limit: "15mb" })); // deja espacio para unas pocas imágenes en base64
app.use(express.static(path.join(__dirname, "public")));

const TIPOS_IMAGEN = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

app.post("/api/chat", async (req, res) => {
  if (!AI_URL || !AI_KEY || !AI_MODEL) {
    return res.status(503).json({ error: "El servidor todavía no tiene su AI_URL, AI_KEY o AI_MODEL configurados." });
  }

  const recibidos = Array.isArray(req.body?.mensajes) ? req.body.mensajes : [];
  const mensajes = recibidos
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!mensajes.length) return res.status(400).json({ error: "Mensaje vacío" });

  // Imágenes opcionales, solo para el último mensaje del usuario (formato con visión).
  const imagenes = Array.isArray(req.body?.imagenes) ? req.body.imagenes.slice(0, 4) : [];
  const ultimo = mensajes[mensajes.length - 1];
  if (imagenes.length && ultimo.role === "user") {
    const partes = [{ type: "text", text: ultimo.content }];
    for (const img of imagenes) {
      const m = typeof img === "string" && img.match(/^data:(image\/[\w+-]+);base64,/);
      if (m && TIPOS_IMAGEN.has(m[1]) && img.length < 8_000_000) partes.push({ type: "image_url", image_url: { url: img } });
    }
    if (partes.length > 1) mensajes[mensajes.length - 1] = { role: "user", content: partes };
  }

  const modelo = req.body?.razonar && AI_MODEL_RAZONAR ? AI_MODEL_RAZONAR : AI_MODEL;

  try {
    const r = await fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${AI_KEY}` },
      body: JSON.stringify({ model: modelo, messages: [{ role: "system", content: PERSONALIDAD }, ...mensajes] }),
    });
    if (!r.ok) {
      console.error("Error del proveedor:", r.status, await r.text());
      return res.status(502).json({ error: "El modelo no respondió. Revisa AI_URL, AI_KEY y AI_MODEL." });
    }
    const datos = await r.json();
    const respuesta = datos.choices?.[0]?.message?.content;
    if (!respuesta) return res.status(502).json({ error: "Respuesta vacía del modelo." });
    return res.json({ respuesta });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: "No se pudo conectar con el proveedor de IA." });
  }
});

const puerto = PORT || 3000;
app.listen(puerto, () => console.log(`NEXORA AI escuchando en el puerto ${puerto}`));
