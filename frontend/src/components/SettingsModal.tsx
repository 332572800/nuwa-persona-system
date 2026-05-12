import { useState, useEffect } from 'react';
import { getSettings, updateSettings } from '../lib/api';
import type { SystemSettings } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function SettingsModal({ open, onClose }: Props) {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (open) {
      getSettings().then(setSettings).catch(() => setMsg('加载设置失败'));
    }
  }, [open]);

  if (!open || !settings) return null;

  const update = (key: keyof SystemSettings, value: string) => {
    setSettings((s) => (s ? { ...s, [key]: value } : s));
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    setMsg('');
    try {
      await updateSettings(settings);
      setMsg('设置已保存');
      setTimeout(() => setMsg(''), 2000);
    } catch {
      setMsg('保存失败');
    }
    setSaving(false);
  };

  const Field = (label: string, key: keyof SystemSettings, placeholder: string, isPassword = false) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type={isPassword ? 'password' : 'text'}
        value={settings[key]}
        onChange={(e) => update(key, e.target.value)}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl mx-4 p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-gray-800">模型 API 设置</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        {/* Distillation Settings */}
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-purple-700 mb-3 border-b border-purple-100 pb-2">
            🧬 蒸馏模型（生成数字分身）
          </h4>
          <div className="space-y-3">
            {Field('API Base URL', 'distill_base_url', 'http://127.0.0.1:8000/v1')}
            {Field('API Key', 'distill_api_key', 'sk-xxx', true)}
            {Field('模型名称', 'distill_model', 'gpt-4')}
          </div>
        </div>

        {/* Chat Settings */}
        <div className="mb-6">
          <h4 className="text-sm font-semibold text-blue-700 mb-3 border-b border-blue-100 pb-2">
            💬 对话模型（与分身聊天）
          </h4>
          <div className="space-y-3">
            {Field('API Base URL', 'chat_base_url', 'http://127.0.0.1:8000/v1')}
            {Field('API Key', 'chat_api_key', 'sk-xxx', true)}
            {Field('模型名称', 'chat_model', 'gpt-4')}
          </div>
        </div>

        {msg && (
          <div className={`text-sm px-3 py-2 rounded-lg mb-4 ${
            msg.includes('失败') ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'
          }`}>
            {msg}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            关闭
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 bg-purple-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-50"
          >
            {saving ? '保存中...' : '保存设置'}
          </button>
        </div>
      </div>
    </div>
  );
}
