import { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import '@xterm/xterm/css/xterm.css'
import './App.css'

type WsStatus = 'connecting' | 'connected' | 'disconnected'
type SessionState = 'stopped' | 'running' | 'error'

interface ServerMessage {
  type: string
  payload?: string
  state?: SessionState
  message?: string
}

export default function App() {
  const [wsStatus, setWsStatus] = useState<WsStatus>('disconnected')
  const [sessionState, setSessionState] = useState<SessionState>('stopped')
  const [statusMessage, setStatusMessage] = useState<string>('')

  const wsRef = useRef<WebSocket | null>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const termContainerRef = useRef<HTMLDivElement | null>(null)

  // Initialize xterm.js
  useEffect(() => {
    const container = termContainerRef.current
    if (!container) return

    const terminal = new Terminal({
      theme: {
        background: '#1e1e1e',
        foreground: '#d4d4d4',
        cursor: '#d4d4d4',
        selectionBackground: '#264f78',
        black: '#1e1e1e',
        brightBlack: '#808080',
        red: '#f44747',
        brightRed: '#f44747',
        green: '#4ec94e',
        brightGreen: '#4ec94e',
        yellow: '#e5c07b',
        brightYellow: '#e5c07b',
        blue: '#569cd6',
        brightBlue: '#569cd6',
        magenta: '#c586c0',
        brightMagenta: '#c586c0',
        cyan: '#4ec9b0',
        brightCyan: '#4ec9b0',
        white: '#d4d4d4',
        brightWhite: '#ffffff',
      },
      fontSize: 14,
      fontFamily: "'Cascadia Code', 'JetBrains Mono', 'Fira Code', Menlo, Monaco, 'Courier New', monospace",
      cursorBlink: true,
      scrollback: 5000,
    })

    const fitAddon = new FitAddon()
    const webLinksAddon = new WebLinksAddon()

    terminal.loadAddon(fitAddon)
    terminal.loadAddon(webLinksAddon)
    terminal.open(container)
    fitAddon.fit()

    termRef.current = terminal
    fitAddonRef.current = fitAddon

    terminal.writeln('\x1b[90mCopilot Web Relay ターミナル\x1b[0m')
    terminal.writeln('\x1b[90m「Start Session」をクリックしてセッションを開始してください\x1b[0m')
    terminal.writeln('')

    return () => {
      terminal.dispose()
      termRef.current = null
      fitAddonRef.current = null
    }
  }, [])

  // Send input via WebSocket
  const sendInput = useCallback((data: string) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'input', payload: data }))
    }
  }, [])

  // Attach onData handler whenever terminal or sendInput changes
  useEffect(() => {
    const terminal = termRef.current
    if (!terminal) return
    const disposable = terminal.onData(sendInput)
    return () => disposable.dispose()
  }, [sendInput])

  // WebSocket connection
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws`

    setWsStatus('connecting')
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      if (wsRef.current !== ws) return
      setWsStatus('connected')
      setStatusMessage('WebSocket 接続完了')
    }

    ws.onmessage = (event: MessageEvent) => {
      if (wsRef.current !== ws) return
      try {
        const msg: ServerMessage = JSON.parse(event.data as string)

        if (msg.type === 'output' && msg.payload !== undefined) {
          termRef.current?.write(msg.payload)
        } else if (msg.type === 'status') {
          if (msg.state) setSessionState(msg.state)
          if (msg.message) setStatusMessage(msg.message)
        } else if (msg.type === 'error') {
          setSessionState('error')
          if (msg.message) setStatusMessage(`エラー: ${msg.message}`)
          termRef.current?.writeln(`\x1b[31mエラー: ${msg.message ?? '不明なエラー'}\x1b[0m`)
        }
      } catch {
        // non-JSON messages are ignored
      }
    }

    ws.onclose = () => {
      if (wsRef.current !== ws) return
      setWsStatus('disconnected')
      setSessionState('stopped')
      setStatusMessage('WebSocket 切断')
    }

    ws.onerror = () => {
      if (wsRef.current !== ws) return
      setWsStatus('disconnected')
      setStatusMessage('WebSocket エラー')
    }

    return () => {
      wsRef.current = null
      ws.close()
    }
  }, [])

  // Window resize handler
  useEffect(() => {
    const handleResize = () => {
      const fitAddon = fitAddonRef.current
      const terminal = termRef.current
      const ws = wsRef.current
      if (!fitAddon || !terminal) return
      fitAddon.fit()
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }))
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const startSession = () => {
    const ws = wsRef.current
    const terminal = termRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN || !terminal) return
    ws.send(JSON.stringify({
      type: 'session',
      action: 'start',
      cols: terminal.cols,
      rows: terminal.rows,
    }))
  }

  const stopSession = () => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    ws.send(JSON.stringify({ type: 'session', action: 'stop' }))
  }

  const isConnected = wsStatus === 'connected'
  const isRunning = sessionState === 'running'

  const wsStatusIcon = wsStatus === 'connected' ? '🟢' : wsStatus === 'connecting' ? '🟡' : '🔴'
  const wsStatusLabel = wsStatus === 'connected' ? 'Connected' : wsStatus === 'connecting' ? 'Connecting' : 'Disconnected'

  const sessionDotClass =
    sessionState === 'running' ? 'dot dot-green' :
    sessionState === 'error'   ? 'dot dot-red'   : 'dot dot-gray'
  const sessionLabel =
    sessionState === 'running' ? 'Running' :
    sessionState === 'error'   ? 'Error'   : 'Stopped'

  return (
    <div className="app">
      <header className="header">
        <h1>Copilot Web Relay</h1>

        <div className="header-buttons">
          <button
            className="btn btn-start"
            onClick={startSession}
            disabled={!isConnected || isRunning}
          >
            Start Session
          </button>
          <button
            className="btn btn-stop"
            onClick={stopSession}
            disabled={!isConnected || !isRunning}
          >
            Stop Session
          </button>
        </div>

        <div className="status-bar">
          <span className="status-item">
            <span>{wsStatusIcon}</span>
            <span>{wsStatusLabel}</span>
          </span>
          <span className="status-item">
            <span className={sessionDotClass}>●</span>
            <span>{sessionLabel}</span>
          </span>
          {statusMessage && (
            <span className="status-message" title={statusMessage}>
              {statusMessage}
            </span>
          )}
        </div>
      </header>

      <div className="terminal-container" ref={termContainerRef} />
    </div>
  )
}
