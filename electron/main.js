// App de escritorio de NEXORA AI: abre la web de NEXORA AI en una ventana propia.
const path = require("path");
const { app, BrowserWindow, shell, session } = require("electron");

const WEB = "https://nexora-ai-2dw9.onrender.com";

function crearVentana() {
  // Solo permitimos el micrófono para la web de NEXORA (para el dictado y la conversación por voz).
  session.defaultSession.setPermissionRequestHandler((webContents, permiso, respuesta, detalles) => {
    const origen = detalles?.requestingUrl || webContents.getURL();
    respuesta(permiso === "media" && origen.startsWith(WEB));
  });

  const ventana = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 380,
    minHeight: 600,
    title: "NEXORA AI",
    backgroundColor: "#03160d",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  ventana.loadURL(WEB);

  // Los enlaces que no son de NEXORA se abren en el navegador normal.
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  ventana.webContents.on("will-navigate", (evento, url) => {
    if (!url.startsWith(WEB)) {
      evento.preventDefault();
      if (url.startsWith("https://")) shell.openExternal(url);
    }
  });
}

app.whenReady().then(crearVentana);
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) crearVentana(); });
app.on("window-all-closed", () => app.quit());
