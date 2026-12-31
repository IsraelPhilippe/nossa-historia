#!/usr/bin/env python3
"""
Servidor localhost leve para montar o site "Nossa História" localmente.
Serve os arquivos estáticos e oferece um endpoint local (/api/upload-foto)
que salva as fotos enviadas pelo navegador diretamente em assets/fotos/
e atualiza data/historia.json automaticamente.
"""

import base64
import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
FOTOS_DIR = BASE_DIR / "assets" / "fotos"
DATA_FILE = BASE_DIR / "data" / "historia.json"

VALID_SLOT_RE = re.compile(r"^(cap-(0[1-9]|[1-9][0-9])|polaroid-(0[1-9]|[1-9][0-9])|foto-final)$")
VALID_EXTS = {"webp", "jpg", "jpeg", "png"}


def update_historia_json(slot_id: str, rel_path: str) -> None:
    with DATA_FILE.open("r", encoding="utf-8") as f:
        data = json.load(f)

    if slot_id.startswith("cap-"):
        idx = int(slot_id.split("-")[1]) - 1
        caps = data.get("historia", {}).get("capitulos", [])
        if 0 <= idx < len(caps):
            caps[idx]["foto"] = rel_path
    elif slot_id.startswith("polaroid-"):
        idx = int(slot_id.split("-")[1]) - 1
        pols = data.get("memorias", {}).get("polaroids", [])
        if 0 <= idx < len(pols):
            pols[idx]["foto"] = rel_path
    elif slot_id == "foto-final":
        if "surpresaFinal" in data:
            data["surpresaFinal"]["foto"] = rel_path

    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


class LocalStoryHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self):
        # Evita cache agressivo durante edição local
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status: int, payload: dict) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == "/api/upload-status":
            self._send_json(200, {"ok": True, "mode": "local-upload"})
            return
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/upload-foto":
            self._send_json(404, {"ok": False, "error": "Rota não encontrada."})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 25 * 1024 * 1024:
                self._send_json(400, {"ok": False, "error": "Tamanho de arquivo inválido (máx. 25 MB)."})
                return

            body = self.rfile.read(length)
            payload = json.loads(body.decode("utf-8"))

            slot_id = str(payload.get("slotId", "")).strip()
            ext = str(payload.get("ext", "webp")).strip().lower().lstrip(".")
            data_b64 = str(payload.get("dataBase64", "")).strip()

            if not VALID_SLOT_RE.match(slot_id):
                self._send_json(400, {"ok": False, "error": "Quadro de foto inválido."})
                return

            if ext not in VALID_EXTS:
                ext = "webp"

            if "," in data_b64:
                data_b64 = data_b64.split(",", 1)[1]

            img_bytes = base64.b64decode(data_b64)
            FOTOS_DIR.mkdir(parents=True, exist_ok=True)

            # Remove versões antigas do mesmo slot com outra extensão (ex: .jpg -> .webp), mantendo os .svg placeholder intactos caso queira reverter
            for old_ext in VALID_EXTS:
                old_file = FOTOS_DIR / f"{slot_id}.{old_ext}"
                if old_file.exists() and old_ext != ext:
                    old_file.unlink()

            target_file = FOTOS_DIR / f"{slot_id}.{ext}"
            with target_file.open("wb") as f:
                f.write(img_bytes)

            rel_path = f"assets/fotos/{slot_id}.{ext}"
            update_historia_json(slot_id, rel_path)

            self._send_json(200, {
                "ok": True,
                "slotId": slot_id,
                "path": rel_path,
                "bytes": len(img_bytes),
            })
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})


def main():
    host = "127.0.0.1"
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), LocalStoryHandler)
    print(f"Servidor local ativo em http://{host}:{port}")
    print("Upload de fotos ativo -> salva automaticamente em assets/fotos/ e data/historia.json")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
