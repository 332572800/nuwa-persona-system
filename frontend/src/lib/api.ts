const BASE = '/api';

export interface Persona {
  id: string;
  name: string;
  description: string;
  skill_content: string | null;
  distill_model: string | null;
}

export interface SystemSettings {
  distill_base_url: string;
  distill_api_key: string;
  distill_model: string;
  chat_base_url: string;
  chat_api_key: string;
  chat_model: string;
}

export async function getSettings(): Promise<SystemSettings> {
  const res = await fetch(`${BASE}/settings`);
  if (!res.ok) throw new Error('Failed to fetch settings');
  return res.json();
}

export async function updateSettings(partial: Partial<SystemSettings>): Promise<SystemSettings> {
  const res = await fetch(`${BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
  if (!res.ok) throw new Error('Failed to update settings');
  return res.json();
}

export async function listPersonas(): Promise<Persona[]> {
  const res = await fetch(`${BASE}/personas`);
  if (!res.ok) throw new Error('Failed to fetch personas');
  return res.json();
}

export async function createPersona(name: string, description: string, files: FileList): Promise<Persona> {
  const form = new FormData();
  form.append('name', name);
  form.append('description', description);
  for (let i = 0; i < files.length; i++) {
    form.append('files', files[i]);
  }
  const res = await fetch(`${BASE}/distill`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Distillation failed');
  return res.json();
}

export async function deletePersona(id: string): Promise<void> {
  await fetch(`${BASE}/personas/${id}`, { method: 'DELETE' });
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SearchResult {
  title: string;
  body: string;
  href: string;
}

export type StreamEvent =
  | { type: 'content'; text: string }
  | { type: 'search_start'; query: string; count: number }
  | { type: 'search_result'; result: SearchResult }
  | { type: 'search_end' }
  | { type: 'reasoning_start' }
  | { type: 'reasoning'; content: string }
  | { type: 'reasoning_end' };

export async function* chatStream(personaId: string, messages: ChatMessage[]): AsyncGenerator<StreamEvent> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ persona_id: personaId, messages }),
  });
  if (!res.ok) throw new Error('Chat failed');
  const reader = res.body?.getReader();
  if (!reader) throw new Error('No response body');
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') return;
        try {
          const parsed = JSON.parse(data);
          switch (parsed.type) {
            case 'content':
              yield { type: 'content', text: parsed.text };
              break;
            case 'search_start':
              yield { type: 'search_start', query: parsed.query, count: parsed.count };
              break;
            case 'search_result':
              yield { type: 'search_result', result: { title: parsed.title, body: parsed.body, href: parsed.href } };
              break;
            case 'search_end':
              yield { type: 'search_end' };
              break;
            case 'reasoning_start':
              yield { type: 'reasoning_start' };
              break;
            case 'reasoning':
              yield { type: 'reasoning', content: parsed.content };
              break;
            case 'reasoning_end':
              yield { type: 'reasoning_end' };
              break;
          }
        } catch { /* skip malformed */ }
      }
    }
  }
}
