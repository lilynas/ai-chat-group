import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatsAPI, agentsAPI } from '../api/client';

export default function DashboardPage() {
    const navigate = useNavigate();
    const [chats, setChats] = useState([]);
    const [agents, setAgents] = useState([]);
    const [showCreate, setShowCreate] = useState(false);
    const [title, setTitle] = useState('');
    const [selectedAgents, setSelectedAgents] = useState([]);
    const [maxRounds, setMaxRounds] = useState(10);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [chatsRes, agentsRes] = await Promise.all([chatsAPI.list(), agentsAPI.list()]);
            setChats(chatsRes.data);
            setAgents(agentsRes.data);
        } catch (e) {
            console.error(e);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        if (selectedAgents.length === 0) return;
        setLoading(true);
        try {
            const res = await chatsAPI.create({
                title,
                max_rounds: maxRounds,
                agent_ids: selectedAgents,
            });
            window.__refreshSidebarChats?.();
            navigate(`/chat/${res.data.id}`);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id, e) => {
        e.stopPropagation();
        if (!confirm('确定删除此群聊？所有消息将被清除。')) return;
        try {
            await chatsAPI.delete(id);
            setChats(chats.filter(c => c.id !== id));
            window.__refreshSidebarChats?.();
        } catch (e) {
            console.error(e);
        }
    };

    const toggleAgent = (id) => {
        setSelectedAgents(prev =>
            prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
        );
    };

    if (showCreate) {
        return (
            <>
                <div className="page-header">
                    <h1>✨ 创建群聊</h1>
                    <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>返回</button>
                </div>
                <div style={{ padding: 24, maxWidth: 600 }}>
                    <form onSubmit={handleCreate}>
                        <div className="form-group">
                            <label className="form-label">群聊标题</label>
                            <input
                                className="form-input" placeholder="例如：产品方案讨论"
                                value={title} onChange={e => setTitle(e.target.value)} required
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">最大轮次</label>
                            <input type="number" className="form-input" min="1" style={{ width: 120 }}
                                value={maxRounds} onChange={e => setMaxRounds(parseInt(e.target.value) || 1)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">选择参与角色 ({selectedAgents.length} 已选)</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                                {agents.length === 0 && (
                                    <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                                        还没有角色，请先到 <a href="/agents" style={{ color: 'var(--accent)' }}>角色管理</a> 创建
                                    </p>
                                )}
                                {agents.map(agent => (
                                    <div
                                        key={agent.id}
                                        onClick={() => toggleAgent(agent.id)}
                                        className="agent-card"
                                        style={{
                                            cursor: 'pointer', padding: 12,
                                            borderColor: selectedAgents.includes(agent.id) ? 'var(--accent)' : undefined,
                                            background: selectedAgents.includes(agent.id) ? 'var(--accent-bg)' : undefined,
                                        }}
                                    >
                                        <div className="agent-card-header" style={{ marginBottom: 0 }}>
                                            <span style={{ fontSize: 24 }}>{agent.avatar}</span>
                                            <div>
                                                <div className="agent-card-name" style={{ fontSize: 14 }}>{agent.name}</div>
                                                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{agent.description}</div>
                                            </div>
                                            {selectedAgents.includes(agent.id) && (
                                                <span style={{ marginLeft: 'auto', color: 'var(--accent)', fontSize: 18 }}>✓</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg" disabled={loading || selectedAgents.length === 0}>
                            {loading ? '创建中...' : '创建群聊'}
                        </button>
                    </form>
                </div>
            </>
        );
    }

    return (
        <>
            <div className="page-header">
                <h1>💬 群聊对话</h1>
                <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="new-chat-btn">
                    + 新建群聊
                </button>
            </div>

            {chats.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon">💬</div>
                    <h2>还没有群聊</h2>
                    <p>创建一个群聊，让 AI 角色们开始讨论吧</p>
                    <button className="btn btn-primary btn-lg" onClick={() => setShowCreate(true)}>
                        创建第一个群聊
                    </button>
                </div>
            ) : (
                <div className="agents-grid">
                    {chats.map(chat => (
                        <div
                            key={chat.id}
                            className="agent-card"
                            onClick={() => navigate(`/chat/${chat.id}`)}
                        >
                            <div className="agent-card-header">
                                <div style={{ display: 'flex', gap: 4 }}>
                                    {chat.agents?.slice(0, 4).map((gca, i) => (
                                        <span key={i} style={{ fontSize: 24 }}>{gca.agent?.avatar || '🤖'}</span>
                                    ))}
                                </div>
                                <div>
                                    <div className="agent-card-name">{chat.title}</div>
                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                        {chat.agents?.length || 0} 位角色 · 第 {chat.current_round} 轮
                                    </div>
                                </div>
                            </div>
                            <div className="agent-card-desc">{chat.description || '点击进入对话'}</div>
                            <div className="agent-card-meta">
                                <span className="agent-tag">
                                    {new Date(chat.updated_at).toLocaleDateString('zh-CN')}
                                </span>
                                {chat.is_active && <span className="agent-tag" style={{ color: 'var(--success)' }}>进行中</span>}
                            </div>
                            <div className="agent-card-actions">
                                <button className="btn btn-icon btn-ghost btn-sm"
                                    onClick={(e) => handleDelete(chat.id, e)} title="删除">
                                    🗑️
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
