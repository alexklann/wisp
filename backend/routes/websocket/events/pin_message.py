from sqlmodel import col, select

from core.client_event import PinMessage
from models import Channel, Message, ServerMember

from ..shared import ConnectionContext


async def process(event: PinMessage, ctx: ConnectionContext) -> None:
    statement = (
        select(Message)
        .join(Channel, col(Message.channel_id) == Channel.id)
        .join(ServerMember, col(ServerMember.server_id) == Channel.server_id)
        .where(Message.id == event.message_id)
        .where(Message.channel_id == event.channel_id)
        .where(ServerMember.user_id == ctx.user_id)
    )
    result = await ctx.session.exec(statement)
    message = result.first()

    if message is None or message.is_pinned == event.status:
        return

    message.is_pinned = event.status
    ctx.session.add(message)
    await ctx.session.commit()
    await ctx.session.refresh(message)

    await ctx.manager.broadcast(
        event.channel_id,
        {
            "type": "message_pinned",
            "message_id": message.id,
            "is_pinned": message.is_pinned,
            "channel_id": event.channel_id,
        },
    )
