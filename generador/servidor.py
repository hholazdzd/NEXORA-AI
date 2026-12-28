"""Generador de imágenes de NEXORA AI.

Corre en una GPU NVIDIA (por ejemplo, Google Colab) con Python, PyTorch y CUDA.
NEXORA AI lo llama desde su servidor con POST /generar-imagen.

Variables de entorno:
  CLAVE_GENERADOR  clave secreta; NEXORA debe enviarla en la cabecera X-Clave.
  MODELO_IMAGEN    modelo de Hugging Face (por defecto stabilityai/sd-turbo).
"""
import base64
import io
import os
import secrets
import threading
import uuid

import torch
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from diffusers import AutoPipelineForText2Image, LTXPipeline
from diffusers.utils import export_to_video

CLAVE = os.environ.get("CLAVE_GENERADOR", "")
MODELO = os.environ.get("MODELO_IMAGEN", "stabilityai/sd-turbo")

if not torch.cuda.is_available():
    raise RuntimeError("No hay GPU NVIDIA disponible. En Colab: Entorno de ejecución > Cambiar tipo > GPU.")

pipe = AutoPipelineForText2Image.from_pretrained(MODELO, torch_dtype=torch.float16, variant="fp16")
pipe = pipe.to("cuda")

app = FastAPI()

# ---------- Video (LTX-Video, en segundo plano) ----------
trabajos = {}
video_pipe = None
cerrojo_video = threading.Lock()


def cargar_video():
    global video_pipe
    if video_pipe is None:
        video_pipe = LTXPipeline.from_pretrained("Lightricks/LTX-Video", torch_dtype=torch.float16)
        video_pipe.enable_model_cpu_offload()  # ahorra memoria de la GPU
    return video_pipe


def trabajo_video(id_, prompt):
    with cerrojo_video:
        try:
            trabajos[id_]["estado"] = "generando"
            with torch.inference_mode():
                frames = cargar_video()(prompt=prompt, width=512, height=320, num_frames=49, num_inference_steps=30).frames[0]
            ruta = f"/tmp/{id_}.mp4"
            export_to_video(frames, ruta, fps=24)
            with open(ruta, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
            trabajos[id_].update(estado="listo", video=f"data:video/mp4;base64,{b64}")
        except Exception as e:
            print("Error de video:", e)
            trabajos[id_].update(estado="error", error="No pude crear el video en la GPU.")


def revisar_clave(x_clave):
    if not CLAVE or not secrets.compare_digest(x_clave, CLAVE):
        raise HTTPException(status_code=401, detail="Clave incorrecta.")


@app.post("/generar-video")
def iniciar_video(pedido: Pedido, x_clave: str = Header(default="")):
    revisar_clave(x_clave)
    id_ = uuid.uuid4().hex
    trabajos[id_] = {"estado": "en cola"}
    threading.Thread(target=trabajo_video, args=(id_, pedido.prompt), daemon=True).start()
    return {"id": id_}


@app.get("/video/{id_}")
def estado_video(id_: str, x_clave: str = Header(default="")):
    revisar_clave(x_clave)
    trabajo = trabajos.get(id_)
    if not trabajo:
        raise HTTPException(status_code=404, detail="No existe ese trabajo.")
    return trabajo


class Pedido(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)


@app.get("/salud")
def salud():
    return {"ok": True, "gpu": torch.cuda.get_device_name(0), "modelo": MODELO}


@app.post("/generar-imagen")
def generar(pedido: Pedido, x_clave: str = Header(default="")):
    revisar_clave(x_clave)
    with torch.inference_mode():
        # sd-turbo necesita pocos pasos y sin guía de texto.
        imagen = pipe(prompt=pedido.prompt, num_inference_steps=2, guidance_scale=0.0, height=512, width=512).images[0]
    buffer = io.BytesIO()
    imagen.save(buffer, format="PNG")
    b64 = base64.b64encode(buffer.getvalue()).decode("ascii")
    return {"imagen": f"data:image/png;base64,{b64}"}
