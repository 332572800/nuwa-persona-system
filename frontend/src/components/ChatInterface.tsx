import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Persona } from '../lib/api';
import type { ChatState } from '../App';

interface Props {
  persona: Persona;
  chatState: ChatState;
  onSend: (input: string) => void;
  onClear: () => void;
  onToggleReasoning: () => void;
}

const markdownComponents: Record<string, React.FC<any>> = {
  p: ({ children, ...props }: any) => <p className="mb-2 last:mb-0" {...props}>{children}</p>,
  strong: ({ children, ...props }: any) => <strong className="font-semibold text-gray-900" {...props}>{children}</strong>,
  em: ({ children, ...props }: any) => <em className="italic" {...props}>{children}</em>,
  code: ({ className, children, ...props }: any) => {
    const isInline = !className;
    return isInline
      ? <code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded text-xs font-mono" {...props}>{children}</code>
      : <code className={className} {...props}>{children}</code>;
  },
  pre: ({ children, ...props }: any) => (
    <pre className="bg-gray-800 text-gray-100 rounded-lg p-3 my-2 overflow-x-auto text-xs font-mono" {...props}>{children}</pre>
  ),
  ul: ({ children, ...props }: any) => <ul className="list-disc list-inside mb-2 space-y-1" {...props}>{children}</ul>,
  ol: ({ children, ...props }: any) => <ol className="list-decimal list-inside mb-2 space-y-1" {...props}>{children}</ol>,
  li: ({ children, ...props }: any) => <li className="text-sm" {...props}>{children}</li>,
  a: ({ children, href, ...props }: any) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-purple-600 underline hover:text-purple-800" {...props}>{children}</a>
  ),
  blockquote: ({ children, ...props }: any) => (
    <blockquote className="border-l-4 border-purple-300 pl-3 my-2 italic text-gray-600" {...props}>{children}</blockquote>
  ),
  h1: ({ children, ...props }: any) => <h1 className="text-lg font-bold mt-3 mb-1" {...props}>{children}</h1>,
  h2: ({ children, ...props }: any) => <h2 className="text-base font-bold mt-3 mb-1" {...props}>{children}</h2>,
  h3: ({ children, ...props }: any) => <h3 className="text-sm font-bold mt-2 mb-1" {...props}>{children}</h3>,
  hr: (props: any) => <hr className="my-3 border-gray-300" {...props} />,
};

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {content}
    </ReactMarkdown>
  );
}

export default function ChatInterface({ persona, chatState, onSend, onClear, onToggleReasoning }: Props) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const {
    messages, streamingContent, isStreaming,
    isSearching, searchQuery, searchResults,
    reasoningContent, isReasoning, reasoningOpen,
  } = chatState;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent, reasoningContent, isReasoning, isSearching]);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    onSend(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasContent = messages.length > 0;
  const showSearchCard = searchResults.length > 0;
  const showReasoningBanner = reasoningContent && !isReasoning;

  return (
    <div className="flex-1 flex flex-col h-screen bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-white flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">{persona.name}</h2>
          <p className="text-xs text-gray-500">
            {persona.description || 'AI 数字分身'}
            {isStreaming && !isSearching && !streamingContent && (
              <span className="ml-2 text-purple-600 font-medium animate-pulse">深度思考中...</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasContent && (
            <button
              onClick={onClear}
              className="text-xs text-gray-400 hover:text-red-500 border border-gray-200 hover:border-red-300 px-3 py-1.5 rounded-lg transition-colors"
            >
              清除对话
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!hasContent && !isStreaming && (
          <div className="text-center text-gray-400 mt-20">
            <div className="text-5xl mb-4">🤖</div>
            <p>开始与 {persona.name} 对话</p>
            {persona.skill_content && (
              <p className="text-xs mt-2 text-purple-400">已蒸馏 · 女娲数字分身</p>
            )}
          </div>
        )}

        {/* Search results card */}
        {showSearchCard && (
          <div className="mx-auto max-w-[80%] bg-blue-50 border border-blue-200 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-blue-600 font-semibold text-sm">🔍 联网检索</span>
              <span className="text-xs text-blue-400">"{searchQuery}"</span>
              <span className="text-xs text-blue-400">· {searchResults.length} 条结果</span>
            </div>
            <div className="space-y-2">
              {searchResults.map((r, i) => (
                <a
                  key={i}
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-white rounded-xl p-3 border border-blue-100 hover:border-blue-300 hover:shadow-sm transition-all"
                >
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-blue-400 font-mono mt-0.5 shrink-0">[{i + 1}]</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-gray-800 truncate">{r.title}</div>
                      <div className="text-xs text-gray-500 mt-1 line-clamp-2">{r.body}</div>
                      <div className="text-xs text-blue-500 mt-1 truncate">{new URL(r.href).hostname}</div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Search in-progress indicator */}
        {isSearching && (
          <div className="flex justify-start">
            <div className="bg-blue-50 border border-blue-200 rounded-2xl rounded-bl-md px-4 py-3 max-w-[80%]">
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
                </div>
                <span className="text-sm text-blue-600">
                  正在联网检索："{searchQuery}"
                  {searchResults.length > 0 && ` (已找到 ${searchResults.length} 条)`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-purple-600 text-white rounded-br-md'
                  : 'bg-gray-100 text-gray-800 rounded-bl-md markdown-body'
              }`}
            >
              {msg.role === 'user' ? (
                <div className="whitespace-pre-wrap">{msg.content}</div>
              ) : (
                <MarkdownContent content={msg.content} />
              )}
            </div>
          </div>
        ))}

        {/* Streaming content */}
        {streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl rounded-bl-md px-4 py-3 text-sm bg-gray-100 text-gray-800 markdown-body">
              <MarkdownContent content={streamingContent} />
              <span className="inline-block w-1.5 h-4 bg-purple-500 ml-0.5 animate-pulse align-middle" />
            </div>
          </div>
        )}

        {/* Deep thinking indicator (streaming but no content yet, not searching) */}
        {isStreaming && !streamingContent && !isSearching && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                  <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }} />
                  <span className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }} />
                </div>
                <span className="text-xs text-purple-500 font-medium">深度思考中...</span>
              </div>
            </div>
          </div>
        )}

        {/* Reasoning toggle (after all messages, when reasoning exists and streaming done) */}
        {showReasoningBanner && (
          <div className="mx-auto max-w-[80%]">
            <button
              onClick={onToggleReasoning}
              className="flex items-center gap-2 text-xs text-gray-500 hover:text-purple-600 transition-colors w-full group"
            >
              <span className={`transform transition-transform ${reasoningOpen ? 'rotate-90' : ''}`}>▸</span>
              <span>思考过程</span>
              <span className="text-gray-300 text-xs">({reasoningContent.length} 字符)</span>
            </button>
            {reasoningOpen && (
              <div className="mt-2 bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-600 max-h-96 overflow-y-auto">
                <div className="whitespace-pre-wrap font-mono">{reasoningContent}</div>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <div className="flex gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`向 ${persona.name} 发送消息... (Enter 发送)`}
            rows={2}
            disabled={isStreaming}
            className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:bg-gray-50"
          />
          <button
            onClick={handleSend}
            disabled={isStreaming || !input.trim()}
            className="bg-purple-600 text-white px-5 rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            {isStreaming ? '等待中' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
