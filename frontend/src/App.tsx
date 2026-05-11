import { useState, useEffect, useCallback, useRef } from 'react';
import { listPersonas } from './lib/api';
import type { Persona, ChatMessage } from './lib/api';
import { chatStream } from './lib/api';
import PersonaList from './components/PersonaList';
import NewPersonaModal from './components/NewPersonaModal';
import ChatInterface from './components/ChatInterface';

export interface ChatState {
  messages: ChatMessage[];
  streamingContent: string;
  isStreaming: boolean;
}

export default function App() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selected, setSelected] = useState<Persona | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [chatStates, setChatStates] = useState<Record<string, ChatState>>({});
  const abortRefs = useRef<Record<string, AbortController>>({});

  const refresh = useCallback(async () => {
    try {
      const data = await listPersonas();
      setPersonas(data);
    } catch {
      // backend may not be running
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const getChatState = (id: string): ChatState =>
    chatStates[id] ?? { messages: [], streamingContent: '', isStreaming: false };

  const handleSend = useCallback(async (personaId: string, userInput: string) => {
    // Read latest state via functional updater
    let history: ChatMessage[] = [];
    setChatStates((s) => {
      const prev = s[personaId] ?? { messages: [], streamingContent: '', isStreaming: false };
      const userMsg: ChatMessage = { role: 'user', content: userInput };
      history = [...prev.messages, userMsg];
      return { ...s, [personaId]: { messages: history, streamingContent: '', isStreaming: true } };
    });

    try {
      let full = '';
      for await (const chunk of chatStream(personaId, history)) {
        full += chunk;
        setChatStates((s) => ({
          ...s,
          [personaId]: {
            messages: [...history, { role: 'assistant', content: full }],
            streamingContent: full,
            isStreaming: true,
          },
        }));
      }
      setChatStates((s) => ({
        ...s,
        [personaId]: {
          messages: [...history, { role: 'assistant', content: full }],
          streamingContent: '',
          isStreaming: false,
        },
      }));
    } catch {
      setChatStates((s) => ({
        ...s,
        [personaId]: {
          messages: [...history, { role: 'assistant', content: '[对话出错，请重试]' }],
          streamingContent: '',
          isStreaming: false,
        },
      }));
    }
  }, []);

  const handleClearChat = useCallback((personaId: string) => {
    // Abort any ongoing stream for this persona
    abortRefs.current[personaId]?.abort();
    delete abortRefs.current[personaId];
    setChatStates((s) => {
      const copy = { ...s };
      delete copy[personaId];
      return copy;
    });
  }, []);

  return (
    <div className="flex h-screen bg-white">
      <PersonaList
        personas={personas}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        onNew={() => setShowNewModal(true)}
        onRefresh={refresh}
      />

      <div className="flex-1 flex items-center justify-center">
        {selected ? (
          <ChatInterface
            key={selected.id}
            persona={selected}
            chatState={getChatState(selected.id)}
            onSend={(input) => handleSend(selected.id, input)}
            onClear={() => handleClearChat(selected.id)}
          />
        ) : (
          <div className="text-center text-gray-400">
            <div className="text-6xl mb-4">🧬</div>
            <p className="text-lg">选择一个数字分身开始对话</p>
            <p className="text-sm mt-2">或创建新的 AI 数字分身</p>
          </div>
        )}
      </div>

      <NewPersonaModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        onCreated={(p) => {
          setPersonas((prev) => [...prev, p]);
          setSelected(p);
        }}
      />
    </div>
  );
}
