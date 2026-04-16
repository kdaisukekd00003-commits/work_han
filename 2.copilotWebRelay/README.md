# Copilot Web Relay

ローカルで動作する GitHub Copilot CLI をブラウザからアクセスできる Web アプリケーション。

## アーキテクチャ

```
Browser (React+xterm.js) ←WebSocket→ Backend (FastAPI) ←PTY→ Copilot CLI (gh copilot)
```

## セットアップ

### バックエンド
```bash
cd backend
pip install -r requirements.txt
python main.py
```

バックエンドは http://localhost:8000 で起動します。

### フロントエンド（開発モード）
```bash
cd frontend
npm install
npm run dev
```

フロントエンドは http://localhost:5173 で起動します。

### フロントエンド（本番ビルド）
```bash
cd frontend
npm run build
# dist/ が backend から静的ファイルとして配信されます
```

## 使い方

1. バックエンドを起動: `cd backend && python main.py`
2. ブラウザで http://localhost:8000 を開く（または開発モードなら http://localhost:5173）
3. **Start Session** ボタンをクリック
4. ターミナルに `gh copilot` CLI が起動します
5. Copilot との会話を開始してください

## 前提条件

- Python 3.10+
- Node.js 18+
- `gh` CLI がインストール済み・認証済みであること（`gh auth login`）
- `gh copilot` 拡張がインストール済みであること（`gh extension install github/gh-copilot`）

## 注意

- `gh copilot` が見つからない場合、デモ用に Python 対話シェル (`python3 -i`) が起動します
- 本アプリはローカルネットワーク内での使用を想定しています

## ディレクトリ構成

```
2.copilotWebRelay/
├── backend/
│   ├── main.py              # FastAPI エントリポイント
│   ├── cli_bridge.py        # PTY プロセス管理
│   ├── websocket_handler.py # WebSocket ハンドラ
│   ├── config.py            # 設定
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # メインコンポーネント
│   │   └── ...
│   ├── package.json
│   └── vite.config.ts
├── planning.md              # 詳細設計書
└── README.md
```
