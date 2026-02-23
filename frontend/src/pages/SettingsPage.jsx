import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { authAPI, syncAPI, llmAPI } from '../api/client';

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

    // LLM test state
    const [llmTesting, setLlmTesting] = useState(false);
    const [llmTestResult, setLlmTestResult] = useState(null);

    // Models state
    const [availableModels, setAvailableModels] = useState([]);
    const [loadingModels, setLoadingModels] = useState(false);
    const [showModelDropdown, setShowModelDropdown] = useState(false);

    const showMessage = (msg) => {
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
            showMessage('保存失败');
        } finally {
            setSaving(false);
        }
    };

    const testLLMConnection = async () => {
        setLlmTesting(true);
        setLlmTestResult(null);
        try {
            const res = await llmAPI.test({
                base_url: llmBaseUrl || undefined,
                api_key: llmApiKey || undefined,
            });
            setLlmTestResult(res.data);
            if (res.data.connected && res.data.models.length > 0) {
                setAvailableModels(res.data.models);
            }
        } catch (e) {
            setLlmTestResult({ connected: false, error: '请求失败' });
        } finally {
            setLlmTesting(false);
        }
    };

    const fetchModels = async () => {
        setLoadingModels(true);
        try {
            const res = await llmAPI.models({
                base_url: llmBaseUrl || undefined,
                api_key: llmApiKey || undefined,
            });
            setAvailableModels(res.data);
            setShowModelDropdown(true);
        } catch (e) {
            showMessage('获取模型列表失败');
        } finally {
            setLoadingModels(false);
        }
    };

    const selectModel = (model) => {
        setLlmModel(model);
        setShowModelDropdown(false);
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
            showMessage('保存失败');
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
            showMessage('导出失败');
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
            showMessage('导入失败');
        }
        e.target.value = '';
    };

    const handleWebDAVPush = async () => {
        try {
            await syncAPI.webdavPush();
            showMessage('已推送到 WebDAV');
        } catch (e) {
            showMessage('推送失败：' + (e.response?.data?.detail || e.message));
        }
    };

    const handleWebDAVPull = async () => {
        if (!confirm('从 WebDAV 拉取将导入数据，确定继续？')) return;
        try {
            const res = await syncAPI.webdavPull();
            showMessage(`拉取成功：${res.data.imported_agents} 个角色, ${res.data.imported_chats} 个群聊`);
            window.__refreshSidebarChats?.();
        } catch (e) {
            showMessage('拉取失败：' + (e.response?.data?.detail || e.message));
        }
    };

    const checkWebDAV = async () => {
        try {
            const res = await syncAPI.webdavStatus();
            showMessage(res.data.connected ? 'WebDAV 连接成功 ✓' : 'WebDAV 连接失败 ✗');
        } catch (e) {
            showMessage('检查连接失败');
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
                        <div style={{ display: 'flex', gap: 8, position: 'relative' }}>
                            <input className="form-input" value={llmModel}
                                onChange={e => setLlmModel(e.target.value)}
                                placeholder="gpt-4o"
                                style={{ flex: 1 }} />
                            <button
                                className="btn btn-secondary btn-sm"
                                onClick={fetchModels}
                                disabled={loadingModels}
                                title="从 Provider 获取可用模型列表"
                            >
                                {loadingModels
                                    ? <span className="spinner" style={{ width: 14, height: 14 }} />
                                    : '📋 获取模型'}
                            </button>
                        </div>

                        {/* Model dropdown */}
                        {showModelDropdown && availableModels.length > 0 && (
                            <div style={{
                                marginTop: 8, maxHeight: 200, overflow: 'auto',
                                border: '1px solid var(--border)', borderRadius: 8,
                                background: 'var(--bg-secondary)',
                            }}>
                                {availableModels.map(model => (
                                    <div
                                        key={model}
                                        onClick={() => selectModel(model)}
                                        style={{
                                            padding: '8px 12px', cursor: 'pointer', fontSize: 13,
                                            borderBottom: '1px solid var(--border)',
                                            background: model === llmModel ? 'var(--accent-bg)' : 'transparent',
                                            color: model === llmModel ? 'var(--accent)' : 'var(--text)',
                                        }}
                                        onMouseEnter={e => e.target.style.background = 'var(--accent-bg)'}
                                        onMouseLeave={e => e.target.style.background = model === llmModel ? 'var(--accent-bg)' : 'transparent'}
                                    >
                                        {model}
                                    </div>
                                ))}
                                <div
                                    onClick={() => setShowModelDropdown(false)}
                                    style={{
                                        padding: '6px 12px', cursor: 'pointer', fontSize: 12,
                                        color: 'var(--text-muted)', textAlign: 'center',
                                    }}
                                >
                                    关闭列表
                                </div>
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-primary" onClick={saveLLMSettings} disabled={saving}>
                            保存 LLM 配置
                        </button>
                        <button className="btn btn-secondary" onClick={testLLMConnection} disabled={llmTesting}>
                            {llmTesting
                                ? <><span className="spinner" style={{ width: 14, height: 14 }} /> 测试中...</>
                                : '🔌 测试连接'}
                        </button>
                    </div>

                    {/* Test result */}
                    {llmTestResult && (
                        <div style={{
                            marginTop: 12, padding: '12px 16px', borderRadius: 8,
                            background: llmTestResult.connected ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                            border: `1px solid ${llmTestResult.connected ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                        }}>
                            <div style={{
                                fontWeight: 600, fontSize: 14, marginBottom: 4,
                                color: llmTestResult.connected ? '#22c55e' : '#f87171',
                            }}>
                                {llmTestResult.connected ? '✅ 连接成功' : '❌ 连接失败'}
                            </div>
                            {llmTestResult.connected && llmTestResult.models.length > 0 && (
                                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                    可用模型数量：{llmTestResult.models.length}
                                </div>
                            )}
                            {llmTestResult.error && (
                                <div style={{ fontSize: 12, color: '#f87171', marginTop: 4, wordBreak: 'break-all' }}>
                                    {llmTestResult.error}
                                </div>
                            )}
                        </div>
                    )}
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
