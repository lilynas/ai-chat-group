import React, { useState, useEffect, useRef } from 'react';
import { logsAPI } from '../api/client';

const LEVEL_COLORS = {
    DEBUG: '#8b8b8b',
    INFO: '#60a5fa',
    WARNING: '#fbbf24',
    ERROR: '#f87171',
    CRITICAL: '#ef4444',
};

export default function LogsPage() {
    const [logs, setLogs] = useState([]);
    const [level, setLevel] = useState('');
    const [search, setSearch] = useState('');
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [loading, setLoading] = useState(false);
    const logsEndRef = useRef(null);
    const intervalRef = useRef(null);

    const fetchLogs = async () => {
        setLoading(true);
        try {
            const params = { limit: 300 };
            if (level) params.level = level;
            if (search) params.search = search;
            const res = await logsAPI.fetch(params);
            setLogs(res.data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, [level]);

    useEffect(() => {
        if (autoRefresh) {
            intervalRef.current = setInterval(fetchLogs, 3000);
        } else {
            clearInterval(intervalRef.current);
        }
        return () => clearInterval(intervalRef.current);
    }, [autoRefresh, level, search]);

    useEffect(() => {
        if (autoRefresh) {
            logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs, autoRefresh]);

    const handleSearch = (e) => {
        e.preventDefault();
        fetchLogs();
    };

    return (
        <>
            <div className="page-header">
                <h1>📋 系统日志</h1>
                <div className="header-actions">
                    <button
                        className={`btn btn-sm ${autoRefresh ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setAutoRefresh(!autoRefresh)}
                    >
                        {autoRefresh ? '⏸ 暂停' : '▶ 自动刷新'}
                    </button>
                    <button className="btn btn-sm btn-secondary" onClick={fetchLogs}>
                        🔄 刷新
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div style={{
                padding: '12px 24px', display: 'flex', gap: 12, alignItems: 'center',
                flexWrap: 'wrap', borderBottom: '1px solid var(--border)',
            }}>
                <select
                    className="form-input"
                    style={{ width: 140, padding: '6px 10px', fontSize: 13 }}
                    value={level} onChange={e => setLevel(e.target.value)}
                >
                    <option value="">全部级别</option>
                    <option value="DEBUG">DEBUG</option>
                    <option value="INFO">INFO</option>
                    <option value="WARNING">WARNING</option>
                    <option value="ERROR">ERROR</option>
                </select>

                <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, flex: 1, minWidth: 200 }}>
                    <input
                        className="form-input"
                        style={{ padding: '6px 10px', fontSize: 13, flex: 1 }}
                        placeholder="搜索日志内容..."
                        value={search} onChange={e => setSearch(e.target.value)}
                    />
                    <button type="submit" className="btn btn-sm btn-secondary">搜索</button>
                </form>

                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {logs.length} 条日志
                    {loading && <span className="spinner" style={{ width: 12, height: 12, marginLeft: 8 }} />}
                </span>
            </div>

            {/* Log entries */}
            <div style={{
                flex: 1, overflow: 'auto', padding: '8px 16px',
                fontFamily: '"Cascadia Code", "Fira Code", "JetBrains Mono", monospace',
                fontSize: 12, lineHeight: 1.7, background: 'var(--bg-primary)',
            }}>
                {logs.length === 0 ? (
                    <div className="empty-state" style={{ padding: 40 }}>
                        <div className="empty-state-icon">📋</div>
                        <h2>暂无日志</h2>
                        <p>应用运行后日志将显示在此处</p>
                    </div>
                ) : (
                    logs.map((entry, i) => (
                        <div key={i} style={{
                            padding: '2px 0', borderBottom: '1px solid var(--border)',
                            display: 'flex', gap: 8, opacity: entry.level === 'DEBUG' ? 0.6 : 1,
                        }}>
                            <span style={{ color: 'var(--text-muted)', flexShrink: 0, width: 170 }}>
                                {entry.timestamp.replace('T', ' ').slice(0, 19)}
                            </span>
                            <span style={{
                                color: LEVEL_COLORS[entry.level] || 'var(--text)',
                                fontWeight: entry.level === 'ERROR' || entry.level === 'CRITICAL' ? 700 : 400,
                                flexShrink: 0, width: 70, textAlign: 'center',
                            }}>
                                {entry.level}
                            </span>
                            <span style={{
                                color: 'var(--text-secondary)', flexShrink: 0, width: 140,
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>
                                {entry.logger}
                            </span>
                            <span style={{
                                color: entry.level === 'ERROR' ? '#f87171' : 'var(--text)',
                                wordBreak: 'break-all', flex: 1,
                            }}>
                                {entry.message}
                            </span>
                        </div>
                    ))
                )}
                <div ref={logsEndRef} />
            </div>
        </>
    );
}
