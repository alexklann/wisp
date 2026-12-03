from typing import Literal, Optional

from pydantic import BaseModel, Field


class Ping(BaseModel):
    type: Literal["ping"]


class SendMessage(BaseModel):
    type: Literal["sendMessage"]
    channel_id: str
    content: str
    attachment_ids: list[str] = Field(default_factory=list)
    reply_to_id: Optional[int] = None
    context: int


class JoinChannel(BaseModel):
    type: Literal["joinChannel"]
    channel_id: str

class MessageContextChanged(BaseModel):
    type: Literal["messageContextChanged"]
    channel_id: str
    message_id: int
    message_context: int

class TypingStart(BaseModel):
    type: Literal["typingStart"]
    channel_id: str


class EditMessage(BaseModel):
    type: Literal["editMessage"]
    channel_id: str
    message_id: int
    content: str
    context: int


class PinMessage(BaseModel):
    type: Literal["pinMessage"]
    channel_id: str
    message_id: int
    status: bool


class DeleteMessage(BaseModel):
    type: Literal["deleteMessage"]
    channel_id: str
    message_id: int


ClientEvent = (
    Ping
    | SendMessage
    | JoinChannel
    | TypingStart
    | EditMessage
    | PinMessage
    | DeleteMessage
    | MessageContextChanged
)
