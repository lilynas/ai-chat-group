import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { shareAPI } from '../api/client';
import MarkdownRenderer from '../components/MarkdownRenderer';

export default function SharePage() {
    const { token } = useParams();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadShare();
    }, [token]);

    const loadShare = async () => {
        try {
            const res = await shareAPI.get(token);
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.detail || '分享链接无效或已过期');
        } finally {
            setLoading(false);
        }
    };

    const getAgent = (agentId) => {
        return data.agents.find(a => a.id === agentId) || { name: 'Unknown', avatar: '🤖' };
    };

    if (loading) {
        return (
            <div className="empty-state" style={{ minHeight: '100vh' }}>
                <div className="spinner" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="empty-state" style={{ minHeight: '100vh' }}>
                <div className="empty-state-icon">😔</div>
                <h2>无法访问</h2>
                <p>{error}</p>
            </div>
        );
    }

    return (
        <div className="share-page">
            <div className="share-header">
                <h1>{data.title}</h1>
                {data.description && <p style={{ color: 'var(--text-secondary)' }}>{data.description}</p>}
                <div className="agents-list" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
                    {data.agents.map(agent => (
                        <span key={agent.id} className="share-agent">
                            {agent.avatar} {agent.name}
                        </span>
                    ))}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 12 }}>
                    {new Date(data.created_at).toLocaleString('zh-CN')}
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {data.messages.map(msg => {
                    const isUser = msg.role === 'user';
                    const agent = isUser ? null : getAgent(msg.agent_id);

                    return (
                        <div key={msg.id} className={`message ${isUser ? 'message-user' : ''}`}
                            style={{ maxWidth: '100%' }}>
                            <div className="message-avatar">
                                {isUser ? '🧑' : agent.avatar}
                            </div>
                            <div className="message-body">
                                <div className="message-header">
                                    <span className="message-name">
                                        {isUser ? '用户' : agent.name}
                                    </span>
                                    <span className="message-time">
                                        {new Date(msg.created_at).toLocaleTimeString('zh-CN', {
                                            hour: '2-digit', minute: '2-digit',
                                        })}
                                    </span>
                                </div>
                                <div className="message-content">
                                    {isUser ? msg.content : <MarkdownRenderer content={msg.content} />}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div style={{ textAlign: 'center', marginTop: 40, padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
                <p>由 <strong>AI 智能体群聊</strong> 生成</p>
            </div>
        </div>
    );
}
