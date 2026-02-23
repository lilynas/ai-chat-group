import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { chatsAPI } from '../api/client';

export default function Sidebar() {
    const { user, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [chats, setChats] = useState([]);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        loadChats();
    }, []);

    const loadChats = async () => {
        try {
            const res = await chatsAPI.list();
            setChats(res.data);
        } catch (e) {
            console.error('Failed to load chats:', e);
        }
    };

    // Expose refresh function globally for other components
    window.__refreshSidebarChats = loadChats;

    return (
        <>
            {/* Mobile overlay */}
            {isOpen && <div className="sidebar-overlay" onClick={() => setIsOpen(false)} />}

            {/* Mobile toggle */}
            <button
                className="btn btn-icon btn-ghost"
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    position: 'fixed', top: 12, left: 12,
                    zIndex: 101, display: 'none',
                }}
                id="sidebar-toggle"
            >
                ☰
            </button>

            <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
                <div className="sidebar-header">
                    <span className="sidebar-logo">🤖</span>
                    <span className="sidebar-title">AI 群聊</span>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                        <button className="btn btn-icon btn-ghost" onClick={toggleTheme} title="切换主题">
                            {theme === 'dark' ? '☀️' : '🌙'}
                        </button>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}>
                        <span className="nav-item-icon">💬</span> 对话
                    </NavLink>
                    <NavLink to="/agents" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}>
                        <span className="nav-item-icon">🧑‍💻</span> 角色管理
                    </NavLink>
                    <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}>
                        <span className="nav-item-icon">⚙️</span> 设置
                    </NavLink>
                    <NavLink to="/logs" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        onClick={() => setIsOpen(false)}>
                        <span className="nav-item-icon">📋</span> 日志
                    </NavLink>

                    <div className="nav-divider" />

                    <div className="chat-list">
                        {chats.map(chat => (
                            <NavLink
                                key={chat.id}
                                to={`/chat/${chat.id}`}
                                className={({ isActive }) => `chat-list-item ${isActive ? 'active' : ''}`}
                                onClick={() => setIsOpen(false)}
                            >
                                <div className="chat-list-avatars">
                                    {chat.agents?.slice(0, 3).map((gca, i) => (
                                        <span key={i}>{gca.agent?.avatar || '🤖'}</span>
                                    ))}
                                </div>
                                <div className="chat-list-info">
                                    <div className="chat-list-title">{chat.title}</div>
                                    <div className="chat-list-time">
                                        {new Date(chat.updated_at).toLocaleDateString('zh-CN')}
                                    </div>
                                </div>
                            </NavLink>
                        ))}
                    </div>
                </nav>

                <div className="sidebar-footer">
                    <div className="nav-item" style={{ justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 13 }}>👤 {user?.username}</span>
                        <button className="btn btn-sm btn-ghost" onClick={() => { logout(); navigate('/login'); }}>
                            退出
                        </button>
                    </div>
                </div>
            </aside>

            <style>{`
        @media (max-width: 768px) {
          #sidebar-toggle { display: flex !important; }
        }
      `}</style>
        </>
    );
}
