import asyncio
import pexpect


class CLIBridge:
    def __init__(self):
        self._process: pexpect.spawn | None = None

    def start(self, cmd: str, cols: int = 120, rows: int = 40) -> None:
        """PTY でサブプロセスを起動する。失敗時は例外を raise。"""
        self._process = pexpect.spawn(
            cmd,
            encoding="utf-8",
            codec_errors="replace",
            dimensions=(rows, cols),
            timeout=None,
        )

    def stop(self) -> None:
        """プロセスを安全に終了する。"""
        if self._process is not None:
            try:
                self._process.close(force=True)
            except Exception:
                pass
            self._process = None

    def send_input(self, text: str) -> None:
        """子プロセスの stdin にテキストを書き込む。"""
        if self._process is not None and self._process.isalive():
            self._process.send(text)

    async def read_output(self):
        """子プロセスの stdout を非同期で読み取り、文字列を yield するジェネレータ。"""
        loop = asyncio.get_event_loop()

        def _read() -> str | None:
            try:
                return self._process.read_nonblocking(size=4096, timeout=0.1)
            except pexpect.TIMEOUT:
                return None
            except pexpect.EOF:
                raise

        while self._process is not None and self._process.isalive():
            try:
                chunk = await loop.run_in_executor(None, _read)
                if chunk:
                    yield chunk
            except pexpect.EOF:
                break
            except Exception:
                break

    @property
    def is_alive(self) -> bool:
        """プロセスが生きているかどうかを返す。"""
        return self._process is not None and self._process.isalive()
