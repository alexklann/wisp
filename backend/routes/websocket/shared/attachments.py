from collections.abc import Sequence
from pathlib import Path

from sqlmodel import col, select
from sqlmodel.ext.asyncio.session import AsyncSession

from models import Attachment, Message


def _attachment_paths(attachment: Attachment) -> list[Path]:
    path = Path(attachment.url.lstrip("/"))
    paths = [path]
    # Images keep a derived thumbnail next to the original.
    if attachment.file_type.startswith("image/"):
        paths.append(path.with_name(f"{path.stem}_thumb{path.suffix}"))
    return paths


def _delete_attachment_files(attachments: Sequence[Attachment]) -> None:
    for attachment in attachments:
        for path in _attachment_paths(attachment):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                pass


async def delete_message_and_attachments(
    session: AsyncSession, message: Message
) -> None:
    attachments = (
        await session.exec(
            select(Attachment).where(col(Attachment.message_id) == message.id)
        )
    ).all()

    for attachment in attachments:
        await session.delete(attachment)
    await session.delete(message)
    await session.commit()

    _delete_attachment_files(attachments)
