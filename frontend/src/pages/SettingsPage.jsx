import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { authAPI, syncAPI } from '../api/client';

export default function SettingsPage() {
    const { user, updateUser } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const [llmBaseUrl, setLlmBaseUrl] = useState(user?.llm_base_url || '');
    const [llmApiKey, setLlmApiKey] = useState(user?.llm_api_key || '');
    const [llmModel, setLlmModel] = useState(user?.llm_model || '');
    const [webdavUrl, setWebdavUrl] = useState(user?.webdav_url || '');
    const [webdavUsername, setWebdavUsername] = useState(user?.webdav_username || '');
    const [webdavPassword, setWebdavPassword] = useState('');
    const [webdavPath, setWebdavPath] = useState(user?.webdav_path || '/ai-group-chat/');

    const showMessage = (msg, isError = false) => {
        setMessage(msg);
        setTimeout(() => setMessage(''), 3000);
    };

    const saveLLMSettings = async () => {
        setSaving(true);
        try {
            const res = await authAPI.updateSettings({
                llm_base_url: llmBaseUrl,
                llm_api_key: llmApiKey,
                llm_model: llmModel,
            });
            updateUser(res.data);
            showMessage('LLM 配置已保存');
        } catch (e) {
            showMessage('保存失败', true);
        } finally {
            setSaving(false);
        }
    };

    const saveWebDAVSettings = async () => {
        setSaving(true);
        try {
            const data = {
                webdav_url: webdavUrl,
                webdav_username: webdavUsername,
                webdav_path: webdavPath,
            };
            if (webdavPassword) data.webdav_password = webdavPassword;
            const res = await authAPI.updateSettings(data);
            updateUser(res.data);
            showMessage('WebDAV 配置已保存');
        } catch (e) {
            showMessage('保存失败', true);
        } finally {
            setSaving(false);
        }
    };

    const handleExport = async () => {
        try {
            const res = await syncAPI.exportData();
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'ai-group-chat-backup.json';
            a.click();
            window.URL.revokeObjectURL(url);
            showMessage('导出成功');
        } catch (e) {
            showMessage('导出失败', true);
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            const res = await syncAPI.importData(file);
            showMessage(`导入成功：${res.data.imported_agents} 个角色, ${res.data.imported_chats} 个群聊`);
            window.__refreshSidebarChats?.();
        } catch (e) {
            showMessage('导入失败', true);
        }
        e.target.value = '';
    };

    const handleWebDAVPush = async () => {
        try {
            await syncAPI.webdavPush();
            showMessage('已推送到 WebDAV');
        } catch (e) {
            showMessage('推送失败：' + (e.response?.data?.detail || e.message), true);
        }
    };

    const handleWebDAVPull = async () => {
        if (!confirm('从 WebDAV 拉取将导入数据，确定继续？')) return;
        try {
            const res = await syncAPI.webdavPull();
            showMessage(`拉取成功：${res.data.imported_agents} 个角色, ${res.data.imported_chats} 个群聊`);
            window.__refreshSidebarChats?.();
        } catch (e) {
            showMessage('拉取失败：' + (e.response?.data?.detail || e.message), true);
        }
    };

    const checkWebDAV = async () => {
        try {
            const res = await syncAPI.webdavStatus();
            showMessage(res.data.connected ? 'WebDAV 连接成功 ✓' : 'WebDAV 连接失败 ✗');
        } catch (e) {
            showMessage('检查连接失败', true);
        }
    };

    return (
        <>
            <div className="page-header">
                <h1>⚙️ 设置</h1>
                {message && (
                    <div style={{
                        padding: '6px 14px', borderRadius: 8, fontSize: 13,
                        background: 'var(--accent-bg)', color: 'var(--accent)',
                    }}>
                        {message}
                    </div>
                )}
            </div>

            <div className="settings-page">
                {/* Theme */}
                <div className="settings-section">
                    <h2>🎨 外观</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 14 }}>主题模式</span>
                        <button className="btn btn-secondary" onClick={toggleTheme}>
                            {theme === 'dark' ? '☀️ 切换亮色' : '🌙 切换暗色'}
                        </button>
                    </div>
                </div>

                {/* LLM */}
                <div className="settings-section">
                    <h2>🧠 LLM 配置</h2>
                    <div className="form-group">
                        <label className="form-label">Base URL</label>
                        <input className="form-input" value={llmBaseUrl}
                            onChange={e => setLlmBaseUrl(e.target.value)}
                            placeholder="https://api.openai.com/v1" />
                    </div>
                    <div className="form-group">
                        <label className="form-label">API Key</label>
                        <input className="form-input" type="password" value={llmApiKey}
                            onChange={e => setLlmApiKey(e.target.value)}
                            placeholder="sk-..." />
                    </div>
                    <div className="form-group">
                        <label className="form-label">默认模型</label>
                        <input className="form-input" value={llmModel}
                            onChange={e => setLlmModel(e.target.value)}
                            placeholder="gpt-4o" />
                    </div>
                    <button className="btn btn-primary" onClick={saveLLMSettings} disabled={saving}>
                        保存 LLM 配置
                    </button>
                </div>

                {/* Import/Export */}
                <div className="settings-section">
                    <h2>📦 数据管理</h2>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-secondary" onClick={handleExport}>
                            📥 导出数据
                        </button>
                        <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                            📤 导入数据
                            <input type="file" accept=".json" onChange={handleImport}
                                style={{ display: 'none' }} />
                        </label>
                    </div>
                </div>

                {/* WebDAV */}
                <div className="settings-section">
                    <h2>☁️ WebDAV 同步</h2>
                    <div className="form-group">
                        <label className="form-label">WebDAV URL</label>
                        <input className="form-input" value={webdavUrl}
                            onChange={e => setWebdavUrl(e.target.value)}
                            placeholder="https://dav.example.com" />
                    </div>
                    <div style={{ display: 'flex', gap: 12 }}>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">用户名</label>
                            <input className="form-input" value={webdavUsername}
                                onChange={e => setWebdavUsername(e.target.value)} />
                        </div>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">密码</label>
                            <input className="form-input" type="password" value={webdavPassword}
                                onChange={e => setWebdavPassword(e.target.value)}
                                placeholder="留空表示不更改" />
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label">远程路径</label>
                        <input className="form-input" value={webdavPath}
                            onChange={e => setWebdavPath(e.target.value)} />
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-primary" onClick={saveWebDAVSettings} disabled={saving}>
                            保存配置
                        </button>
                        <button className="btn btn-secondary" onClick={checkWebDAV}>
                            🔌 测试连接
                        </button>
                        <button className="btn btn-secondary" onClick={handleWebDAVPush}>
                            ⬆️ 推送
                        </button>
                        <button className="btn btn-secondary" onClick={handleWebDAVPull}>
                            ⬇️ 拉取
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}
