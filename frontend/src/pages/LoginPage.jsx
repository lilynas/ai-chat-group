import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
    const { login, register } = useAuth();
    const [isRegister, setIsRegister] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (isRegister) {
                await register(username, password);
            } else {
                await login(username, password);
            }
        } catch (err) {
            setError(err.response?.data?.detail || '操作失败，请重试');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <h1>🤖 AI 群聊</h1>
                <p className="subtitle">多智能体协作对话平台</p>

                {error && (
                    <div style={{
                        padding: '10px 14px', borderRadius: 8, marginBottom: 16,
                        background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', fontSize: 13,
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">用户名</label>
                        <input
                            id="username" type="text" className="form-input"
                            placeholder="请输入用户名"
                            value={username} onChange={e => setUsername(e.target.value)}
                            required autoComplete="username"
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">密码</label>
                        <input
                            id="password" type="password" className="form-input"
                            placeholder="请输入密码"
                            value={password} onChange={e => setPassword(e.target.value)}
                            required autoComplete={isRegister ? 'new-password' : 'current-password'}
                        />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={loading} id="submit-btn">
                        {loading ? <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                            : isRegister ? '注册' : '登录'}
                    </button>
                </form>

                <div className="login-toggle">
                    {isRegister ? '已有账号？' : '没有账号？'}
                    <a onClick={() => { setIsRegister(!isRegister); setError(''); }}>
                        {isRegister ? '去登录' : '注册'}
                    </a>
                </div>
            </div>
        </div>
    );
}
