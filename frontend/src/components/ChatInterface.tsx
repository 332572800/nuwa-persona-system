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
}

// Custom component styles for markdown rendering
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

export default function ChatInterface({ persona, chatState, onSend, onClear }: Props) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, streamingContent, isStreaming } = chatState;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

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

  return (
    <div className="flex-1 flex flex-col h-screen bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-white flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">{persona.name}</h2>
          <p className="text-xs text-gray-500">
            {persona.description || 'AI 数字分身'}
            {isStreaming && (
              <span className="ml-2 text-purple-600 font-medium animate-pulse">思考中...</span>
            )}
          </p>
        </div>
        {hasContent && (
          <button
            onClick={onClear}
            className="text-xs text-gray-400 hover:text-red-500 border border-gray-200 hover:border-red-300 px-3 py-1.5 rounded-lg transition-colors"
          >
            清除对话
          </button>
        )}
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

        {/* Streaming message */}
        {streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl rounded-bl-md px-4 py-3 text-sm bg-gray-100 text-gray-800 markdown-body">
              <MarkdownContent content={streamingContent} />
              <span className="inline-block w-1.5 h-4 bg-purple-500 ml-0.5 animate-pulse align-middle" />
            </div>
          </div>
        )}

        {/* Thinking indicator (streaming but no content yet) */}
        {isStreaming && !streamingContent && (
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
            {isStreaming ? '思考中' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
