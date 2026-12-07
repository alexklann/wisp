use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum ClientEvent {
    #[serde(rename = "ping")]
    Ping,

    #[serde(rename = "sendMessage")]
    SendMessage {
        channel_id: String,
        content: String,
        #[serde(default)]
        attachment_ids: Vec<String>,
        #[serde(default)]
        reply_to_id: Option<i64>,
        context: i64,
    },

    #[serde(rename = "joinChannel")]
    JoinChannel { channel_id: String },

    #[serde(rename = "messageContextChanged")]
    MessageContextChanged {
        channel_id: String,
        message_id: i64,
        message_context: i64,
    },

    #[serde(rename = "typingStart")]
    TypingStart { channel_id: String },

    #[serde(rename = "editMessage")]
    EditMessage {
        channel_id: String,
        message_id: i64,
        content: String,
        context: i64,
    },

    #[serde(rename = "pinMessage")]
    PinMessage {
        channel_id: String,
        message_id: i64,
        status: bool,
    },

    #[serde(rename = "deleteMessage")]
    DeleteMessage { channel_id: String, message_id: i64 },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Attachment {
    pub id: String,
    pub url: String,
    pub file_type: String,
    pub file_size: i64,
    pub file_name: String,
    pub created_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RepliedMessagePreview {
    pub id: i64,
    pub content: Option<String>,
    pub sender_username: String,
    #[serde(default)]
    pub has_attachment: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: i64,
    pub channel_id: String,
    pub sender_id: String,
    pub sender_username: String,
    pub sender_display_name: String,
    pub sender_avatar_url: Option<String>,
    pub content: Option<String>,
    pub message_type: String,
    pub edited_at: Option<String>,
    pub reply_to_id: Option<i64>,
    pub is_deleted: bool,
    pub is_pinned: bool,
    pub context: Option<i64>,
    pub created_at: String,
    #[serde(default)]
    pub attachments: Vec<Attachment>,
    #[serde(default)]
    pub replied_message: Option<RepliedMessagePreview>,
    #[serde(default)]
    pub data: Option<serde_json::Value>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "type")]
pub enum ServerEvent {
    #[serde(rename = "message")]
    Message(ChatMessage),

    #[serde(rename = "message_deleted")]
    MessageDeleted { message_id: i64, channel_id: String },

    #[serde(rename = "message_edited")]
    MessageEdited {
        message_id: i64,
        message_content: Option<String>,
        message_context: Option<i64>,
        channel_id: String,
    },

    #[serde(rename = "message_context_changed")]
    MessageContextChanged {
        message_id: i64,
        message_context: i64,
        channel_id: String,
    },

    #[serde(rename = "message_pinned")]
    MessagePinned {
        message_id: i64,
        is_pinned: bool,
        channel_id: String,
    },

    #[serde(rename = "joined_channel")]
    JoinedChannel { channel_id: String },

    #[serde(rename = "typingStart")]
    TypingStart {
        channel_id: String,
        user_id: String,
        display_name: String,
    },
}

impl ServerEvent {
    pub fn decode(text: &str) -> Option<Self> {
        if text == "Pong" {
            return None;
        }
        serde_json::from_str(text).ok()
    }
}
