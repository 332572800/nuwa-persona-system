import type { Persona } from '../lib/api';

interface Props {
  personas: Persona[];
  selectedId: string | null;
  onSelect: (p: Persona) => void;
  onNew: () => void;
  onRefresh: () => void;
}

export default function PersonaList({ personas, selectedId, onSelect, onNew, onRefresh }: Props) {
  return (
    <div className="w-72 border-r border-gray-200 h-screen flex flex-col bg-gray-50 shrink-0">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800">AI 数字分身</h2>
        <p className="text-xs text-gray-500 mt-1">女娲蒸馏系统</p>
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
              {p.skill_content && (
                <span className="inline-block mt-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                  已蒸馏
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
