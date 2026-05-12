import type { Persona } from '../lib/api';

interface Props {
  personas: Persona[];
  selectedId: string | null;
  onSelect: (p: Persona) => void;
  onNew: () => void;
  onRefresh: () => void;
  onSettings: () => void;
}

export default function PersonaList({ personas, selectedId, onSelect, onNew, onRefresh, onSettings }: Props) {
  return (
    <div className="w-72 border-r border-gray-200 h-screen flex flex-col bg-gray-50 shrink-0">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">AI 数字分身</h2>
            <p className="text-xs text-gray-500 mt-1">女娲蒸馏系统</p>
          </div>
          <button
            onClick={onSettings}
            className="text-gray-400 hover:text-purple-600 p-1.5 rounded-lg hover:bg-purple-50 transition-colors"
            title="模型 API 设置"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="flex gap-2 p-3 border-b border-gray-200">
        <button
          onClick={onNew}
          className="flex-1 bg-purple-600 text-white py-2 px-3 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors"
        >
          + 新建分身
        </button>
        <button
          onClick={onRefresh}
          className="px-3 py-2 text-gray-500 hover:text-gray-700 border border-gray-300 rounded-lg text-sm transition-colors"
          title="刷新列表"
        >
          ↻
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {personas.length === 0 ? (
          <div className="p-6 text-center text-gray-400 text-sm">
            还没有数字分身
            <br />
            点击上方按钮创建一个
          </div>
        ) : (
          personas.map((p) => (
            <div
              key={p.id}
              onClick={() => onSelect(p)}
              className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors ${
                selectedId === p.id ? 'bg-purple-50 border-l-4 border-l-purple-500' : ''
              }`}
            >
              <div className="font-medium text-gray-800 text-sm">{p.name}</div>
              <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                {p.description || '暂无简介'}
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {p.skill_content && (
                  <span className="inline-block text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                    已蒸馏
                  </span>
                )}
                {p.distill_model && (
                  <span className="inline-block text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-mono truncate max-w-[160px]" title={`蒸馏模型: ${p.distill_model}`}>
                    {p.distill_model}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
