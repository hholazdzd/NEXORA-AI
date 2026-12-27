# NEXORA AI

Chat asistente gamer y de programación, con su propio servidor.

## Lo que trae

- Página con diseño oscuro, historial de chats, adjuntar fotos y archivos de texto/código, dictado por voz y botón para copiar bloques de código.
- `server.js`: un servidor en Node/Express que guarda tu clave de API y habla con el proveedor de IA que elijas.

## Cómo probarlo en tu computadora

Necesitas [Node.js](https://nodejs.org) 18 o más nuevo instalado.

```bash
npm install
cp .env.example .env
```

Consigue tu clave gratis en [Google AI Studio](https://aistudio.google.com/apikey) (necesitas 18 años o más) y pégala en `.env`, en `AI_KEY`. El archivo ya trae listos `AI_URL` y `AI_MODEL` para Gemini. Luego:

```bash
npm start
```

Abre `http://localhost:3000` en tu navegador.

**El archivo `.env` nunca se sube a GitHub** (está en `.gitignore`), porque ahí va tu clave secreta.

## Cómo publicarlo en internet

1. Sube este repositorio a GitHub (si ya lo tienes aquí, listo).
2. Crea una cuenta en un servicio como [Render](https://render.com) o [Railway](https://railway.app).
3. Crea un "Web Service" nuevo e indícale este repositorio.
4. En sus variables de entorno (Environment Variables), agrega `AI_URL`, `AI_KEY`, `AI_MODEL` y, si quieres, `AI_MODEL_RAZONAR`.
5. Despliega. El servicio instala con `npm install` y arranca con `npm start` automáticamente.

**No compartas tu enlace público con la clave puesta sin algún control de uso**, porque cualquiera que lo abra gastará tu cuota de IA.

## Qué hace cada botón

- **📎 / 📷**: adjunta imágenes o archivos de texto/código a tu mensaje.
- **🎤**: dicta por voz (funciona en Chrome y navegadores basados en Chromium).
- **💡 Razonar**: usa el modelo de `AI_MODEL_RAZONAR` si lo configuraste, para preguntas más difíciles.
- El historial de chats se guarda en el navegador de cada persona (no en el servidor).
