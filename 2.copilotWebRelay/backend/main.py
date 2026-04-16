import os
from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from config import config
from websocket_handler import WebSocketHandler

app = FastAPI(title="Copilot Web Relay")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/", response_class=HTMLResponse)
async def root():
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return FileResponse(str(index))
    return HTMLResponse(content=_placeholder_html(), status_code=200)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket(config.websocket_path)
async def websocket_endpoint(websocket: WebSocket):
    handler = WebSocketHandler(websocket)
    await handler.handle()


def _placeholder_html() -> str:
    return """<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <title>Copilot Web Relay</title>
  <style>
    body { font-family: sans-serif; display: flex; align-items: center;
           justify-content: center; height: 100vh; margin: 0; background: #0d1117; color: #c9d1d9; }
    .box { text-align: center; }
    code { background: #161b22; padding: 4px 8px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="box">
    <h1>🤖 Copilot Web Relay</h1>
    <p>バックエンドは起動しています。</p>
    <p>フロントエンドをビルドするには:</p>
    <code>cd frontend &amp;&amp; npm install &amp;&amp; npm run build</code>
  </div>
</body>
</html>"""


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=config.host, port=config.port, reload=True)
