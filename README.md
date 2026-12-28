# NEXORA AI

<p align="center">
  <img src="mobile/assets/icon.png" width="160" alt="Logo de NEXORA AI">
</p>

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
4. En sus variables de entorno (Environment Variables), agrega `AI_URL`, `AI_KEY`, `AI_MODEL` y, si quieres, `AI_MODEL_RAZONAR`, `AI_MODELOS`, `AI_BUSQUEDA_KEY`, `AI_IMAGEN_URL`, `AI_IMAGEN_KEY` y `AI_IMAGEN_MODEL` (todas las opcionales están explicadas en `.env.example`).
5. Despliega. El servicio instala con `npm install` y arranca con `npm start` automáticamente.

**No compartas tu enlace público con la clave puesta sin algún control de uso**, porque cualquiera que lo abra gastará tu cuota de IA.

## Qué hace cada botón

- **📎 / 📷**: adjunta imágenes o archivos de texto/código a tu mensaje.
- **🎤**: dicta por voz (funciona en Chrome y navegadores basados en Chromium).
- **🎙️ Conversar por voz**: NEXORA te responde en voz alta y vuelve a escuchar cuando termina de hablar.
- **💡 Razonar**: usa el modelo de `AI_MODEL_RAZONAR` si lo configuraste, para preguntas más difíciles.
- **⚖️ Comparar 2 modelos**: responde la misma pregunta con dos modelos de `AI_MODELOS`, uno debajo del otro.
- **👥 Equipo de agentes**: un planificador divide la tarea, un ejecutor la resuelve y un revisor la corrige.
- **🔗 Enlaces**: si pegas un enlace `https://` en tu mensaje, NEXORA lee la página pública y la usa en su respuesta.
- **🌐 Buscar en internet**: busca en la web con `AI_BUSQUEDA_KEY` y cita las fuentes.
- **🎨 Generar imagen** o escribir `/imagen tu descripción`: crea una imagen con `AI_IMAGEN_URL` y `AI_IMAGEN_KEY`.
- **🧠 Memoria**: lo que NEXORA recuerda de ti. Escribe «recuerda que…» en el chat para guardar algo.
- **🤖 Mis asistentes**: crea tus propios asistentes con tus instrucciones y aparecen en la lista de modos.
- **▶️ Ejecutar / 👁️ Vista previa / 🔧 Corregir**: en los bloques de código, JavaScript y Python se ejecutan dentro de tu navegador (aislados), el HTML se muestra como vista previa, y «Corregir con IA» le envía el error al asistente.
- El historial de chats, la memoria y los asistentes se guardan en el navegador de cada persona (no en el servidor).

## Límites que conviene saber

- NEXORA no controla tu computadora, no entrena una IA desde cero y no ejecuta tareas programadas.
- El código de Python se ejecuta en tu navegador con Pyodide la primera vez tarda en cargar.
- El servidor limita a 30 peticiones por minuto por persona para cuidar tu cuota de IA.

## App para Android e iOS (Codemagic)

La carpeta `mobile/` tiene una app con [Capacitor](https://capacitorjs.com) que abre la web de NEXORA AI en tu teléfono. Su logo y su portada están en `mobile/assets/`.

- **Android:** en codemagic.io conecta este repositorio y ejecuta el flujo `android-apk`. Genera un APK de prueba que se descarga al terminar.
- **iOS:** ejecuta el flujo `ios-build`. Solo compila el proyecto para verificar que no tiene errores. Para instalarla en un iPhone necesitas una cuenta de Apple Developer (de pago) y configurar la firma en Codemagic.

Si cambias la dirección de la web, edita `mobile/capacitor.config.json` y ejecuta `npx cap sync` dentro de `mobile/`.
