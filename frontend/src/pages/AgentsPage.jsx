import React, { useState, useEffect } from 'react';
import { agentsAPI } from '../api/client';

export default function AgentsPage() {
    const [agents, setAgents] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editingAgent, setEditingAgent] = useState(null);
    const [showGenerate, setShowGenerate] = useState(false);
    const [generateDesc, setGenerateDesc] = useState('');
    const [generating, setGenerating] = useState(false);
    const [form, setForm] = useState({
        name: '', avatar: '🤖', description: '', system_prompt: '',
        model: '', provider_base_url: '', provider_api_key: '', temperature: 0.7,
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [agentsRes, templatesRes] = await Promise.all([
                agentsAPI.list(),
                agentsAPI.templates(),
            ]);
            setAgents(agentsRes.data);
            setTemplates(templatesRes.data);
        } catch (e) {
            console.error(e);
        }
    };

    const openCreate = (template = null) => {
        if (template) {
            setForm({
                name: template.name, avatar: template.avatar, description: template.description,
                system_prompt: template.system_prompt, model: '', provider_base_url: '',
                provider_api_key: '', temperature: template.temperature || 0.7,
            });
        } else {
            setForm({
                name: '', avatar: '🤖', description: '', system_prompt: '',
                model: '', provider_base_url: '', provider_api_key: '', temperature: 0.7,
            });
        }
        setEditingAgent(null);
        setShowModal(true);
    };

    const openEdit = (agent) => {
        setForm({
            name: agent.name, avatar: agent.avatar, description: agent.description,
            system_prompt: agent.system_prompt, model: agent.model || '',
            provider_base_url: agent.provider_base_url || '',
            provider_api_key: agent.provider_api_key || '',
            temperature: agent.temperature,
        });
        setEditingAgent(agent);
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingAgent) {
                await agentsAPI.update(editingAgent.id, form);
            } else {
                await agentsAPI.create(form);
            }
            setShowModal(false);
            loadData();
        } catch (e) {
            console.error(e);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('确定删除此角色？')) return;
        try {
            await agentsAPI.delete(id);
            loadData();
        } catch (e) {
            console.error(e);
        }
    };

    const handleGenerate = async () => {
        if (!generateDesc.trim()) return;
        setGenerating(true);
        try {
            await agentsAPI.generate({ description: generateDesc, language: 'zh' });
            setShowGenerate(false);
            setGenerateDesc('');
            loadData();
        } catch (e) {
            console.error(e);
            alert('生成失败，请检查 LLM 配置');
        } finally {
            setGenerating(false);
        }
    };

    const EMOJI_LIST = ['🤖', '👨‍💼', '👩‍💻', '🧑‍🔬', '🎨', '📋', '🏗️', '🔍', '🌐', '📊', '💡', '🎯', '⚡', '🛡️', '📝', '🧠'];

    return (
        <>
            <div className="page-header">
                <h1>🧑‍💻 角色管理</h1>
                <div className="header-actions">
                    <button className="btn btn-secondary" onClick={() => setShowGenerate(true)}>
                        ✨ AI 生成
                    </button>
                    <button className="btn btn-primary" onClick={() => openCreate()} id="create-agent-btn">
                        + 创建角色
                    </button>
                </div>
            </div>

            {/* Templates section */}
            {templates.length > 0 && (
                <div style={{ padding: '16px 24px 0' }}>
                    <h3 style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                        📦 内置模板 — 点击快速创建
                    </h3>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                        {templates.map((t, i) => (
                            <button key={i} className="btn btn-secondary btn-sm" onClick={() => openCreate(t)}>
                                {t.avatar} {t.name}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Agents grid */}
            <div className="agents-grid">
                {agents.filter(a => !a.is_template).map(agent => (
                    <div key={agent.id} className="agent-card" onClick={() => openEdit(agent)}>
                        <div className="agent-card-header">
                            <div className="agent-card-avatar">{agent.avatar}</div>
                            <div>
                                <div className="agent-card-name">{agent.name}</div>
                            </div>
                        </div>
                        <div className="agent-card-desc">{agent.description || agent.system_prompt.slice(0, 80) + '...'}</div>
                        <div className="agent-card-meta">
                            <span className="agent-tag">🌡️ {agent.temperature}</span>
                            {agent.model && <span className="agent-tag">🧠 {agent.model}</span>}
                        </div>
                        <div className="agent-card-actions">
                            <button className="btn btn-icon btn-ghost btn-sm"
                                onClick={(e) => { e.stopPropagation(); handleDelete(agent.id); }} title="删除">
                                🗑️
                            </button>
                        </div>
                    </div>
                ))}

                {agents.filter(a => !a.is_template).length === 0 && (
                    <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                        <div className="empty-state-icon">🧑‍💻</div>
                        <h2>还没有自定义角色</h2>
                        <p>使用模板快速创建，或让 AI 为你生成</p>
                    </div>
                )}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingAgent ? '编辑角色' : '创建角色'}</h2>
                            <button className="btn btn-icon btn-ghost" onClick={() => setShowModal(false)}>✕</button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label className="form-label">头像</label>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    {EMOJI_LIST.map(emoji => (
                                        <button key={emoji} type="button"
                                            style={{
                                                fontSize: 24, padding: 6, border: '2px solid',
                                                borderColor: form.avatar === emoji ? 'var(--accent)' : 'transparent',
                                                borderRadius: 8, background: form.avatar === emoji ? 'var(--accent-bg)' : 'transparent',
                                                cursor: 'pointer',
                                            }}
                                            onClick={() => setForm(f => ({ ...f, avatar: emoji }))}
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">名称</label>
                                <input className="form-input" value={form.name}
                                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">简介</label>
                                <input className="form-input" value={form.description}
                                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">系统提示词</label>
                                <textarea className="form-textarea" rows={5} value={form.system_prompt}
                                    onChange={e => setForm(f => ({ ...f, system_prompt: e.target.value }))} required />
                            </div>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <div className="form-group" style={{ flex: 1 }}>
                                    <label className="form-label">模型 (可选覆盖)</label>
                                    <input className="form-input" value={form.model} placeholder="使用默认模型"
                                        onChange={e => setForm(f => ({ ...f, model: e.target.value }))} />
                                </div>
                                <div className="form-group" style={{ width: 100 }}>
                                    <label className="form-label">温度</label>
                                    <input type="number" className="form-input" min="0" max="2" step="0.1"
                                        value={form.temperature}
                                        onChange={e => setForm(f => ({ ...f, temperature: parseFloat(e.target.value) || 0.7 }))} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Provider Base URL (可选)</label>
                                <input className="form-input" value={form.provider_base_url} placeholder="使用默认"
                                    onChange={e => setForm(f => ({ ...f, provider_base_url: e.target.value }))} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Provider API Key (可选)</label>
                                <input className="form-input" type="password" value={form.provider_api_key} placeholder="使用默认"
                                    onChange={e => setForm(f => ({ ...f, provider_api_key: e.target.value }))} />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>取消</button>
                                <button type="submit" className="btn btn-primary">
                                    {editingAgent ? '保存' : '创建'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* AI Generate Modal */}
            {showGenerate && (
                <div className="modal-overlay" onClick={() => setShowGenerate(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
                        <div className="modal-header">
                            <h2>✨ AI 生成角色</h2>
                            <button className="btn btn-icon btn-ghost" onClick={() => setShowGenerate(false)}>✕</button>
                        </div>
                        <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>
                            描述你想要的角色，AI 将自动生成名称、头像和系统提示词
                        </p>
                        <div className="form-group">
                            <label className="form-label">角色描述</label>
                            <textarea className="form-textarea" rows={3}
                                placeholder="例如：一位精通前端开发的高级工程师，擅长React和TypeScript"
                                value={generateDesc}
                                onChange={e => setGenerateDesc(e.target.value)} />
                        </div>
                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={() => setShowGenerate(false)}>取消</button>
                            <button className="btn btn-primary" onClick={handleGenerate}
                                disabled={generating || !generateDesc.trim()}>
                                {generating ? (
                                    <><span className="spinner" style={{ width: 14, height: 14 }} /> 生成中...</>
                                ) : '生成'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
