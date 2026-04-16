import asyncio
import json
from fastapi import WebSocket
from cli_bridge import CLIBridge
from config import config


class WebSocketHandler:
    def __init__(self, websocket: WebSocket):
        self._ws = websocket
        self._bridge: CLIBridge | None = None
        self._output_task: asyncio.Task | None = None

    async def handle(self) -> None:
        """WebSocket セッションのメインループ。"""
        await self._ws.accept()
        try:
            while True:
                raw = await self._ws.receive_text()
                msg = json.loads(raw)
                await self._dispatch(msg)
        except Exception:
            pass
        finally:
            await self._cleanup()

    async def _dispatch(self, msg: dict) -> None:
        msg_type = msg.get("type")
        if msg_type == "session":
            action = msg.get("action")
            if action == "start":
                await self._start_session(
                    cols=msg.get("cols", 120),
                    rows=msg.get("rows", 40),
                )
            elif action == "stop":
                await self._stop_session()
        elif msg_type == "input":
            if self._bridge and self._bridge.is_alive:
                self._bridge.send_input(msg.get("payload", ""))
        elif msg_type == "resize":
            if self._bridge and self._bridge.is_alive:
                cols = msg.get("cols", 80)
                rows = msg.get("rows", 24)
                if self._bridge._process is not None:
                    self._bridge._process.setwinsize(rows, cols)

    async def _start_session(self, cols: int, rows: int) -> None:
        """CLI プロセスを起動し、出力読み取りタスクを開始する。"""
        if self._bridge and self._bridge.is_alive:
            self._bridge.stop()

        self._bridge = CLIBridge()
        cmd = config.get_cli_command()
        try:
            self._bridge.start(cmd, cols=cols, rows=rows)
        except Exception as e:
            await self._send({"type": "status", "payload": f"Error: {e}", "state": "error"})
            return

        await self._send({"type": "status", "payload": "Session started", "state": "running"})
        self._output_task = asyncio.create_task(self._stream_output())

    async def _stop_session(self) -> None:
        """セッションを停止する。"""
        await self._cleanup()
        await self._send({"type": "status", "payload": "Session stopped", "state": "stopped"})

    async def _stream_output(self) -> None:
        """CLIBridge の出力を WebSocket に転送する。"""
        try:
            async for chunk in self._bridge.read_output():
                await self._send({"type": "output", "payload": chunk})
        except Exception:
            pass

    async def _cleanup(self) -> None:
        """バックグラウンドタスクをキャンセルし、CLIBridge を停止する。"""
        if self._output_task and not self._output_task.done():
            self._output_task.cancel()
            try:
                await self._output_task
            except asyncio.CancelledError:
                pass
        if self._bridge:
            self._bridge.stop()
            self._bridge = None

    async def _send(self, data: dict) -> None:
        try:
            await self._ws.send_text(json.dumps(data, ensure_ascii=False))
        except Exception:
            pass
