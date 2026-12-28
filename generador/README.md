# Generador de imágenes con GPU (Google Colab)

Este generador usa Python, PyTorch y CUDA en una GPU NVIDIA gratuita de Google Colab.
NEXORA AI en Render lo llama para dibujar imágenes con `/imagen`.

Limitaciones: la sesión gratuita se apaga cuando termina o cuando pasa un rato sin uso, y el enlace público cambia en cada sesión. Hay que actualizar `GENERADOR_URL` en Render cada vez. Los videos no entran en la GPU gratuita.

## Pasos en Google Colab

Abre https://colab.research.google.com, crea un cuaderno nuevo y activa la GPU en **Entorno de ejecución > Cambiar tipo de entorno de ejecución > GPU T4**.

**Celda 1: comprobar la GPU**

```python
!nvidia-smi
```

**Celda 2: instalar dependencias**

```python
!pip install -q fastapi uvicorn diffusers transformers accelerate safetensors
```

**Celda 3: descargar el servidor**

```python
!wget -q https://raw.githubusercontent.com/hholazdzd/NEXORA-AI/main/generador/servidor.py -O servidor.py
```

**Celda 4: definir la clave secreta** (inventa una clave larga; la usarás también en Render)

```python
%env CLAVE_GENERADOR=cambia-esta-clave-por-una-larga-y-privada
```

**Celda 5: arrancar el servidor en segundo plano**

```python
!nohup uvicorn servidor:app --host 0.0.0.0 --port 8000 > servidor.log 2>&1 &
!sleep 60 && curl -s http://localhost:8000/salud
```

Si la respuesta muestra `"gpu"`, el servidor funciona. La primera vez tarda porque descarga el modelo.

**Celda 6: crear el enlace público**

```python
!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O cloudflared
!chmod +x cloudflared
!nohup ./cloudflared tunnel --url http://localhost:8000 > tunel.log 2>&1 &
!sleep 10 && grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' tunel.log | head -1
```

Copia la dirección `https://...trycloudflare.com` que aparece.

## Conectar con NEXORA AI en Render

En Render, abre tu servicio de NEXORA AI > **Environment** y configura:

- `GENERADOR_URL` = la dirección del paso 6 (sin barra al final)
- `GENERADOR_CLAVE` = la misma clave del paso 4

Guarda los cambios. Render se reinicia solo y `/imagen` empezará a usar tu GPU mientras la sesión de Colab esté encendida.

## Video

El video usa el modelo LTX-Video (Lightricks), que se carga la primera vez que pides un video. Con GPU T4 tarda varios minutos por clip de unos 2 segundos a 512×320. Si Colab se queda sin memoria, baja `num_frames` o `num_inference_steps` en `servidor.py` y vuelve a arrancar el servidor. El primer video también descarga varios GB, así que tarda más.

En NEXORA, escribe por ejemplo "haz un video de un gato corriendo en la playa". La app avisa mientras se crea y muestra el reproductor cuando termina.
