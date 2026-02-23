import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';

export default function MarkdownRenderer({ content }) {
    if (!content) return null;

    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeHighlight, rehypeRaw, rehypeKatex]}
            components={{
                pre({ children }) {
                    return <pre className="code-block">{children}</pre>;
                },
                code({ inline, className, children, ...props }) {
                    if (inline) {
                        return <code className="inline-code" {...props}>{children}</code>;
                    }
                    return <code className={className} {...props}>{children}</code>;
                },
                a({ href, children }) {
                    return (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                            {children}
                        </a>
                    );
                },
            }}
        >
            {content}
        </ReactMarkdown>
    );
}
