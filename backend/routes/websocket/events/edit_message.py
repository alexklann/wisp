from datetime import datetime

from sqlmodel import col, select

from core.client_event import EditMessage
from models import Channel, Message, ServerMember

from ..shared import ConnectionContext, delete_message_and_attachments


async def process(event: EditMessage, ctx: ConnectionContext) -> None:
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

    if message is None:
        return

    # Clearing the content while editing deletes the message.
    if not event.content.strip():
        if message.sender_id != ctx.user_id:
            return

        await delete_message_and_attachments(ctx.session, message)

        await ctx.manager.broadcast(
            event.channel_id,
            {
                "type": "message_deleted",
                "message_id": event.message_id,
                "channel_id": event.channel_id,
            },
        )
        return

    message.content = event.content
    message.context = event.context
    message.edited_at = datetime.now()
    ctx.session.add(message)
    await ctx.session.commit()
    await ctx.session.refresh(message)

    await ctx.manager.broadcast(
        event.channel_id,
        {
            "type": "message_edited",
            "message_id": message.id,
            "message_content": message.content,
            "message_context": message.context,
            "channel_id": event.channel_id,
        },
    )
