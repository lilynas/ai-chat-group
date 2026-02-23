"""Markdown export utilities."""
from app.models import GroupChat


def render_chat_to_markdown(chat: GroupChat) -> str:
    """Render a group chat conversation to a human-readable Markdown document."""
    lines = []
    lines.append(f"# {chat.title}")
    lines.append("")

    if chat.description:
        lines.append(f"> {chat.description}")
        lines.append("")

    # Participants
    lines.append("## 参与者")
    lines.append("")
    for gca in chat.agents:
        agent = gca.agent
        lines.append(f"- {agent.avatar} **{agent.name}**：{agent.description}")
    lines.append("")

    # Messages
    lines.append("## 对话记录")
    lines.append("")

    current_round = 0
    for msg in chat.messages:
        if msg.round_number > current_round:
            current_round = msg.round_number
            lines.append(f"---")
            lines.append(f"### 第 {current_round} 轮")
            lines.append("")

        if msg.role == "user":
            lines.append(f"#### 🧑 用户")
        else:
            agent = msg.agent
            avatar = agent.avatar if agent else "🤖"
            name = agent.name if agent else "Unknown"
            lines.append(f"#### {avatar} {name}")

        lines.append("")
        lines.append(msg.content)
        lines.append("")

    # Footer
    lines.append("---")
    lines.append(f"*生成时间：{chat.created_at.strftime('%Y-%m-%d %H:%M')}*")

    return "\n".join(lines)
