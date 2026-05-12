import { useState, useEffect, useCallback } from 'react';
import { listPersonas } from './lib/api';
import type { Persona, ChatMessage, SearchResult } from './lib/api';
import { chatStream } from './lib/api';
import PersonaList from './components/PersonaList';
import NewPersonaModal from './components/NewPersonaModal';
import ChatInterface from './components/ChatInterface';
import SettingsModal from './components/SettingsModal';

export interface ChatState {
  messages: ChatMessage[];
  streamingContent: string;
  isStreaming: boolean;
  isSearching: boolean;
  searchQuery: string;
  searchResults: SearchResult[];
  reasoningContent: string;
  isReasoning: boolean;
  reasoningOpen: boolean;
}

function emptyChatState(): ChatState {
  return {
    messages: [],
    streamingContent: '',
    isStreaming: false,
    isSearching: false,
    searchQuery: '',
    searchResults: [],
    reasoningContent: '',
    isReasoning: false,
    reasoningOpen: false,
  };
}

export default function App() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selected, setSelected] = useState<Persona | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [chatStates, setChatStates] = useState<Record<string, ChatState>>({});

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
    chatStates[id] ?? emptyChatState();

  const updateState = (personaId: string, patch: Partial<ChatState>) => {
    setChatStates((s) => ({
      ...s,
      [personaId]: { ...(s[personaId] ?? emptyChatState()), ...patch },
    }));
  };

  const handleSend = useCallback(async (personaId: string, userInput: string) => {
    let history: ChatMessage[] = [];
    setChatStates((s) => {
      const prev = s[personaId] ?? emptyChatState();
      const userMsg: ChatMessage = { role: 'user', content: userInput };
      history = [...prev.messages, userMsg];
      return {
        ...s,
        [personaId]: {
          ...emptyChatState(),
          messages: history,
          isStreaming: true,
        },
      };
    });

    try {
      let full = '';
      let reasoning = '';
      let results: SearchResult[] = [];
      for await (const event of chatStream(personaId, history)) {
        switch (event.type) {
          case 'search_start':
            updateState(personaId, {
              messages: history, isStreaming: true, isSearching: true,
              searchQuery: event.query, searchResults: [],
            });
            break;
          case 'search_result':
            results = [...results, event.result];
            updateState(personaId, {
              messages: history, isStreaming: true, isSearching: true,
              searchResults: results,
            });
            break;
          case 'search_end':
            updateState(personaId, {
              messages: history, isStreaming: true, isSearching: false,
              searchResults: results,
            });
            break;
          case 'reasoning_start':
            reasoning = '';
            updateState(personaId, {
              messages: history, isStreaming: true, isReasoning: true,
              reasoningContent: '', reasoningOpen: true,
            });
            break;
          case 'reasoning':
            reasoning += event.content;
            updateState(personaId, {
              messages: history, isStreaming: true, isReasoning: true,
              reasoningContent: reasoning,
            });
            break;
          case 'reasoning_end':
            updateState(personaId, {
              messages: history, isStreaming: true, isReasoning: false,
              reasoningContent: reasoning,
            });
            break;
          case 'content':
            full += event.text;
            setChatStates((s) => ({
              ...s,
              [personaId]: {
                ...(s[personaId] ?? emptyChatState()),
                messages: [...history, { role: 'assistant', content: full }],
                streamingContent: full,
                isStreaming: true,
                isSearching: false,
                isReasoning: false,
              },
            }));
            break;
        }
      }
      setChatStates((s) => ({
        ...s,
        [personaId]: {
          messages: [...history, { role: 'assistant', content: full }],
          streamingContent: '',
          isStreaming: false,
          isSearching: false,
          isReasoning: false,
          searchQuery: '',
          searchResults: results,
          reasoningContent: reasoning,
          reasoningOpen: false,
        },
      }));
    } catch {
      updateState(personaId, {
        messages: [...history, { role: 'assistant', content: '[对话出错，请重试]' }],
        streamingContent: '', isStreaming: false, isSearching: false, isReasoning: false,
      });
    }
  }, []);

  const handleClearChat = useCallback((personaId: string) => {
    setChatStates((s) => {
      const copy = { ...s };
      delete copy[personaId];
      return copy;
    });
  }, []);

  const handleToggleReasoning = useCallback((personaId: string) => {
    setChatStates((s) => ({
      ...s,
      [personaId]: {
        ...(s[personaId] ?? emptyChatState()),
        reasoningOpen: !(s[personaId]?.reasoningOpen ?? false),
      },
    }));
  }, []);

  return (
    <div className="flex h-screen bg-white">
      <PersonaList
        personas={personas}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        onNew={() => setShowNewModal(true)}
        onRefresh={refresh}
        onSettings={() => setShowSettings(true)}
      />

      <div className="flex-1 flex items-center justify-center">
        {selected ? (
          <ChatInterface
            key={selected.id}
            persona={selected}
            chatState={getChatState(selected.id)}
            onSend={(input) => handleSend(selected.id, input)}
            onClear={() => handleClearChat(selected.id)}
            onToggleReasoning={() => handleToggleReasoning(selected.id)}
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

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
      />
    </div>
  );
}
