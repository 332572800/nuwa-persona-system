import { useState, useRef } from 'react';
import { createPersona } from '../lib/api';
import type { Persona } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (persona: Persona) => void;
}

const STAGES = ['', '特征提取中...', '草稿生成中...', '自我反思修正中...'];

export default function NewPersonaModal({ open, onClose, onCreated }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSubmit = async () => {
    if (!name.trim()) { setError('请输入分身名称'); return; }
    if (!files || files.length === 0) { setError('请上传至少一个文件'); return; }

    setError('');
    setLoading(true);
    setStage(1);

    // Simulate stage progress since API is synchronous
    const stageInterval = setInterval(() => {
      setStage((s) => Math.min(s + 1, 3));
    }, 3000);

    try {
      const persona = await createPersona(name.trim(), description.trim(), files);
      clearInterval(stageInterval);
      setStage(0);
      setLoading(false);
      setName('');
      setDescription('');
      setFiles(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onCreated(persona);
      onClose();
    } catch (e: any) {
      clearInterval(stageInterval);
      setError(e.message || '蒸馏失败，请重试');
      setLoading(false);
      setStage(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-gray-800">新建数字分身</h3>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">分身名称 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：Elon Musk"
              disabled={loading}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">简介</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="一句话描述这个分身"
              disabled={loading}
              className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">上传资料 (PDF/TXT) *</label>
            <div
              onClick={() => !loading && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                loading
                  ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                  : files && files.length > 0
                  ? 'border-green-400 bg-green-50'
                  : 'border-gray-300 hover:border-purple-400 hover:bg-purple-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.txt"
                disabled={loading}
                onChange={(e) => setFiles(e.target.files)}
                className="hidden"
              />
              {files && files.length > 0 ? (
                <div className="text-sm text-green-700">
                  已选择 {files.length} 个文件：
                  {Array.from(files).map((f, i) => (
                    <div key={i} className="text-xs mt-1">{f.name}</div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-gray-500">
                  <div className="text-3xl mb-2">📁</div>
                  点击或拖拽文件到此处
                  <br />
                  <span className="text-xs text-gray-400">支持 PDF、TXT 格式</span>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 text-sm px-4 py-2.5 rounded-lg">{error}</div>
          )}

          {loading && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-purple-500 border-t-transparent" />
                <span className="text-sm font-medium text-purple-700">{STAGES[stage]}</span>
              </div>
              <p className="text-xs text-purple-500 mt-2">
                女娲正在深度思考与反思，这大约需要 1-3 分钟...
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="flex-1 bg-purple-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '蒸馏中...' : '开始蒸馏'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
