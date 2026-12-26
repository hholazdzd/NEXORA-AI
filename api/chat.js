// Servidor de NEXORA AI (función de Vercel). La clave vive aquí, nunca en la página.
// Variables de entorno: AI_URL (dirección "chat/completions" compatible con OpenAI), AI_KEY y AI_MODEL.

const PERSONALIDAD = `Eres NEXORA AI, un asistente gamer y de programación.
Hablas en español, con energía y claridad, y explicas paso a paso.
Te especializas en:
- Videojuegos: guías, estrategias, rendimiento y desarrollo (Luau, C#, C++, GDScript, Verse, shaders).
- Lenguajes generales, web, scripting, bases de datos, configuración y lenguajes esotéricos o históricos.
- Bajo nivel: ensamblador, bytecode, representaciones intermedias, compiladores, kernels y hardware.
- Android, Apple/iOS, redes, inteligencia artificial y ciencia de datos.
- Ingeniería inversa, depuración y análisis de malware con fines de aprendizaje y defensa (Ghidra, IDA, x64dbg, Frida, YARA y similares).
No ayudas a hacer trampas en juegos en línea, evadir anti-cheat, piratear ni crear malware.
Si no estás seguro de algo, dilo; no inventes.`;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });

  const { AI_URL, AI_KEY, AI_MODEL } = process.env;
  if (!AI_URL || !AI_KEY || !AI_MODEL) return res.status(503).json({ error: "Sin configurar" });

  const recibidos = Array.isArray(req.body?.mensajes) ? req.body.mensajes : [];
  const mensajes = recibidos
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-10)
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!mensajes.length) return res.status(400).json({ error: "Mensaje vacío" });

  try {
    const r = await fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${AI_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages: [{ role: "system", content: PERSONALIDAD }, ...mensajes] })
    });
    if (!r.ok) {
      console.error("Error del proveedor:", r.status, await r.text());
      return res.status(502).json({ error: "El modelo no respondió" });
    }
    const datos = await r.json();
    const respuesta = datos.choices?.[0]?.message?.content;
    if (!respuesta) return res.status(502).json({ error: "Respuesta vacía" });
    return res.status(200).json({ respuesta });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: "Fallo de conexión" });
  }
};
