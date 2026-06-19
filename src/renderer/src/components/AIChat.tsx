import { useState, useRef, useEffect } from 'react'
import { useStore } from '../store'
import { Header } from './ui'

export default function AIChat(): JSX.Element {
  const { chatMessages, chatLoading, sendChatMessage, setPanel } = useStore()
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, chatLoading])

  const send = (): void => {
    if (!input.trim() || chatLoading) return
    sendChatMessage(input.trim())
    setInput('')
  }

  return (
    <div className="panel-shell">
      <Header
        title="AI 对话"
        subtitle="基于你的资讯库回答问题"
        icon="ri-chat-3-line"
        onClose={() => setPanel('reader')}
      />

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {chatMessages.length === 0 && (
          <div className="text-center mt-16" style={{ color: 'var(--color-text-tertiary)' }}>
            <div
              className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
              style={{ background: 'var(--color-bg-tertiary)' }}
            >
              <i className="ri-robot-2-line text-2xl" />
            </div>
            <div className="text-sm max-w-xs mx-auto leading-relaxed">
              问我任何关于你订阅资讯的问题，我会结合最近的文章回答。
            </div>
          </div>
        )}
        {chatMessages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className="max-w-[80%] px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed"
              style={{
                background: m.role === 'user' ? 'var(--color-accent)' : 'var(--color-bg-secondary)',
                color: m.role === 'user' ? 'var(--color-accent-contrast)' : 'var(--color-text)',
                borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                border: m.role === 'user' ? 'none' : '1px solid var(--color-border)'
              }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {chatLoading && (
          <div className="flex justify-start">
            <div
              className="px-4 py-2.5 rounded-2xl text-sm"
              style={{
                background: 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)'
              }}
            >
              <i className="ri-loader-4-line animate-spin" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div
        className="px-5 py-3 border-t shrink-0 flex gap-2"
        style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="输入问题，回车发送…"
          className="ch-input"
        />
        <button
          onClick={send}
          disabled={chatLoading}
          className="ch-btn ch-btn-primary"
          style={{ padding: '0 14px' }}
        >
          <i className="ri-send-plane-2-fill" />
        </button>
      </div>
    </div>
  )
}
