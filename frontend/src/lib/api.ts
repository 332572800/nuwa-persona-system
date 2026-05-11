const BASE = '/api';

export interface Persona {
  id: string;
  name: string;
  description: string;
  skill_content: string | null;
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

export async function* chatStream(personaId: string, messages: ChatMessage[]): AsyncGenerator<string> {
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
          if (parsed.content) yield parsed.content;
        } catch { /* skip malformed */ }
      }
    }
  }
}
