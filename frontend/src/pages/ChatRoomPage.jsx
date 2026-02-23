import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { chatsAPI, createChatWebSocket } from '../api/client';
import MarkdownRenderer from '../components/MarkdownRenderer';

export default function ChatRoomPage() {
    const { chatId } = useParams();
    const [chat, setChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [rounds, setRounds] = useState(1);
    const [mentionedAgents, setMentionedAgents] = useState([]);
    const [isStreaming, setIsStreaming] = useState(false);
    const [streamingMessages, setStreamingMessages] = useState({}); // agentId -> partial content
    const [currentAgent, setCurrentAgent] = useState(null);
    const [shareUrl, setShareUrl] = useState('');
    const wsRef = useRef(null);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        loadChat();
        return () => {
            if (wsRef.current) {
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [chatId]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, streamingMessages]);

    const loadChat = async () => {
        try {
            const res = await chatsAPI.get(chatId);
            setChat(res.data);
            setMessages(res.data.messages || []);
        } catch (e) {
            console.error(e);
        }
    };

    const getAgentInfo = useCallback((agentId) => {
        if (!chat) return { name: 'Unknown', avatar: '🤖' };
        const gca = chat.agents?.find(a => a.agent_id === agentId);
        return gca?.agent || { name: 'Unknown', avatar: '🤖' };
    }, [chat]);

    const connectWebSocket = () => {
        const ws = createChatWebSocket(chatId);
        wsRef.current = ws;

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);

            switch (data.type) {
                case 'user_message':
                    setMessages(prev => [...prev, {
                        id: data.message_id,
                        role: 'user',
                        content: data.content,
                        agent_id: null,
                        created_at: new Date().toISOString(),
                    }]);
                    break;

                case 'agent_start':
                    setCurrentAgent(data);
                    setStreamingMessages(prev => ({ ...prev, [data.agent_id]: '' }));
                    break;

                case 'token':
                    setStreamingMessages(prev => ({
                        ...prev,
                        [data.agent_id]: (prev[data.agent_id] || '') + data.content,
                    }));
                    break;

                case 'agent_done':
                    setStreamingMessages(prev => {
                        const content = prev[data.agent_id] || '';
                        if (content) {
                            setMessages(msgs => [...msgs, {
                                id: data.message_id,
                                role: 'assistant',
                                content,
                                agent_id: data.agent_id,
                                created_at: new Date().toISOString(),
                            }]);
                        }
                        const next = { ...prev };
                        delete next[data.agent_id];
                        return next;
                    });
                    break;

                case 'round_start':
                    break;

                case 'round_done':
                    break;

                case 'chat_done':
                    setIsStreaming(false);
                    setCurrentAgent(null);
                    setStreamingMessages({});
                    break;

                case 'interrupted':
                    setIsStreaming(false);
                    setStreamingMessages(prev => {
                        const content = prev[data.agent_id] || '';
                        if (content) {
                            setMessages(msgs => [...msgs, {
                                id: `interrupted-${Date.now()}`,
                                role: 'assistant',
                                content: content + '\n\n*[已中断]*',
                                agent_id: data.agent_id,
                                created_at: new Date().toISOString(),
                            }]);
                        }
                        const next = { ...prev };
                        delete next[data.agent_id];
                        return next;
                    });
                    break;

                case 'error':
                    console.error('Chat error:', data.error);
                    setIsStreaming(false);
                    break;
            }
        };

        ws.onerror = () => {
            setIsStreaming(false);
        };

        ws.onclose = () => {
            setIsStreaming(false);
        };

        return ws;
    };

    const handleSend = () => {
        if (!input.trim() || isStreaming) return;

        setIsStreaming(true);

        let ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            ws = connectWebSocket();
            ws.onopen = () => {
                ws.send(JSON.stringify({
                    type: 'message',
                    content: input.trim(),
                    rounds,
                    mentioned_agent_ids: mentionedAgents,
                }));
            };
        } else {
            ws.send(JSON.stringify({
                type: 'message',
                content: input.trim(),
                rounds,
                mentioned_agent_ids: mentionedAgents,
            }));
        }

        setInput('');
        setMentionedAgents([]);
    };

    const handleInterrupt = () => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'interrupt' }));
        }
        chatsAPI.interrupt(chatId).catch(() => { });
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleShare = async () => {
        try {
            const res = await chatsAPI.share(chatId, {});
            const url = `${window.location.origin}/share/${res.data.token}`;
            setShareUrl(url);
            navigator.clipboard?.writeText(url);
        } catch (e) {
            console.error(e);
        }
    };

    const toggleMention = (agentId) => {
        setMentionedAgents(prev =>
            prev.includes(agentId) ? prev.filter(a => a !== agentId) : [...prev, agentId]
        );
    };

    if (!chat) {
        return <div className="empty-state"><div className="spinner" /></div>;
    }

    return (
        <div className="chat-container">
            {/* Header */}
            <div className="page-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                        {chat.agents?.map((gca, i) => (
                            <span key={i} title={gca.agent?.name} style={{ fontSize: 20 }}>
                                {gca.agent?.avatar || '🤖'}
                            </span>
                        ))}
                    </div>
                    <div>
                        <h1 style={{ fontSize: 16 }}>{chat.title}</h1>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {chat.agents?.length} 位角色 · 第 {chat.current_round} 轮
                        </div>
                    </div>
                </div>
                <div className="header-actions">
                    <button className="btn btn-sm btn-secondary" onClick={handleShare}>
                        📤 分享
                    </button>
                </div>
            </div>

            {/* Share URL toast */}
            {shareUrl && (
                <div style={{
                    padding: '10px 16px', background: 'var(--accent-bg)', color: 'var(--accent)',
                    fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                    <span>分享链接已复制：{shareUrl}</span>
                    <button className="btn btn-ghost btn-sm" onClick={() => setShareUrl('')}>✕</button>
                </div>
            )}

            {/* Messages */}
            <div className="chat-messages">
                {messages.length === 0 && Object.keys(streamingMessages).length === 0 && (
                    <div className="empty-state">
                        <div className="empty-state-icon">💬</div>
                        <h2>开始对话</h2>
                        <p>发送一条消息，让 AI 角色们开始讨论吧</p>
                    </div>
                )}

                {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const agent = isUser ? null : getAgentInfo(msg.agent_id);

                    return (
                        <div key={msg.id} className={`message ${isUser ? 'message-user' : ''}`}>
                            <div className="message-avatar">
                                {isUser ? '🧑' : (agent?.avatar || '🤖')}
                            </div>
                            <div className="message-body">
                                <div className="message-header">
                                    <span className="message-name">
                                        {isUser ? '你' : (agent?.name || 'Agent')}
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

                {/* Streaming messages */}
                {Object.entries(streamingMessages).map(([agentId, content]) => {
                    const agent = getAgentInfo(agentId);
                    return (
                        <div key={`streaming-${agentId}`} className="message">
                            <div className="message-avatar">{agent?.avatar || '🤖'}</div>
                            <div className="message-body">
                                <div className="message-header">
                                    <span className="message-name">{agent?.name || 'Agent'}</span>
                                    <div className="loading-dots">
                                        <span /><span /><span />
                                    </div>
                                </div>
                                <div className="message-content">
                                    <MarkdownRenderer content={content} />
                                    <span className="streaming-cursor" />
                                </div>
                            </div>
                        </div>
                    );
                })}

                <div ref={messagesEndRef} />
            </div>

            {/* Input bar */}
            <div className="chat-input-bar">
                <div className="chat-input-wrapper">
                    {/* Mention tags */}
                    <div className="chat-input-options">
                        <span>@提及：</span>
                        <div className="mention-tags">
                            {chat.agents?.map(gca => (
                                <span
                                    key={gca.agent_id}
                                    className={`mention-tag ${mentionedAgents.includes(gca.agent_id) ? 'active' : ''}`}
                                    onClick={() => toggleMention(gca.agent_id)}
                                >
                                    {gca.agent?.avatar} {gca.agent?.name}
                                </span>
                            ))}
                        </div>
                    </div>

                    <textarea
                        ref={inputRef}
                        className="chat-input"
                        placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isStreaming}
                        rows={1}
                        id="chat-input"
                    />

                    <div className="chat-input-options">
                        <span>轮次：</span>
                        <input
                            type="number" className="rounds-input" min="1"
                            value={rounds} onChange={e => setRounds(parseInt(e.target.value) || 1)}
                            disabled={isStreaming}
                        />
                    </div>
                </div>

                {isStreaming ? (
                    <button className="btn btn-danger" onClick={handleInterrupt} id="stop-btn">
                        ⏹ 停止
                    </button>
                ) : (
                    <button className="btn btn-primary" onClick={handleSend}
                        disabled={!input.trim()} id="send-btn">
                        发送
                    </button>
                )}
            </div>
        </div>
    );
}
