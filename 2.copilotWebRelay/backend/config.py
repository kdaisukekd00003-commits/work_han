from dataclasses import dataclass, field
from typing import List
import shutil


@dataclass
class Config:
    cli_command: str = "gh copilot suggest"
    websocket_path: str = "/ws"
    cors_origins: List[str] = field(default_factory=lambda: ["*"])
    host: str = "0.0.0.0"
    port: int = 8000

    def get_cli_command(self) -> str:
        """gh copilot が存在しない場合は python3 -i をフォールバックとして返す"""
        if shutil.which("gh") is not None:
            return self.cli_command
        return "python3 -i"


config = Config()
