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

import torch
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from diffusers import AutoPipelineForText2Image

CLAVE = os.environ.get("CLAVE_GENERADOR", "")
MODELO = os.environ.get("MODELO_IMAGEN", "stabilityai/sd-turbo")

if not torch.cuda.is_available():
    raise RuntimeError("No hay GPU NVIDIA disponible. En Colab: Entorno de ejecución > Cambiar tipo > GPU.")

pipe = AutoPipelineForText2Image.from_pretrained(MODELO, torch_dtype=torch.float16, variant="fp16")
pipe = pipe.to("cuda")

app = FastAPI()


class Pedido(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)


@app.get("/salud")
def salud():
    return {"ok": True, "gpu": torch.cuda.get_device_name(0), "modelo": MODELO}


@app.post("/generar-imagen")
def generar(pedido: Pedido, x_clave: str = Header(default="")):
    if not CLAVE or not secrets.compare_digest(x_clave, CLAVE):
        raise HTTPException(status_code=401, detail="Clave incorrecta.")
    with torch.inference_mode():
        # sd-turbo necesita pocos pasos y sin guía de texto.
        imagen = pipe(prompt=pedido.prompt, num_inference_steps=2, guidance_scale=0.0, height=512, width=512).images[0]
    buffer = io.BytesIO()
    imagen.save(buffer, format="PNG")
    b64 = base64.b64encode(buffer.getvalue()).decode("ascii")
    return {"imagen": f"data:image/png;base64,{b64}"}
