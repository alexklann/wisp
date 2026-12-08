use std::collections::HashMap;

use anyhow::{Context, Result};
use futures_util::{SinkExt, StreamExt};
use keyring::Entry;
use tokio::sync::mpsc;
use tokio_tungstenite::tungstenite::Message;

pub mod events;

pub use events::{ClientEvent, ServerEvent};

const BASE_URL: &str = "http://127.0.0.1:8000";
const WS_URL: &str = "ws://127.0.0.1:8000";

pub async fn login() -> Result<String> {
    let mut request_body = HashMap::new();
    request_body.insert("username", "test");
    request_body.insert("password", "asdfasdfA12!");

    let client = reqwest::Client::new();
    let res = client
        .post(format!("{BASE_URL}/api/auth/login/"))
        .json(&request_body)
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = res.json().await?;
    let token = body
        .get("token")
        .and_then(|token| token.as_str())
        .map(str::to_owned)
        .context("login response did not contain a token")?;

    Ok(token)
}

pub async fn reigster() -> Result<String> {
    let mut request_body = HashMap::new();
    request_body.insert("username", "test");
    request_body.insert("display_name", "Test");
    request_body.insert("password", "asdfasdfA12!");

    let client = reqwest::Client::new();
    let res = client
        .post(format!("{BASE_URL}/api/auth/register/"))
        .json(&request_body)
        .send()
        .await?
        .error_for_status()?;

    let body: serde_json::Value = res.json().await?;
    let token = body
        .get("token")
        .and_then(|token| token.as_str())
        .map(str::to_owned)
        .context("register response did not contain a token")?;

    Entry::new("wisp", "client-token")?.set_password(&token)?;

    Ok(token)
}

#[derive(Clone)]
pub struct WebSocketConnection {
    event_tx: mpsc::UnboundedSender<ClientEvent>,
}

impl WebSocketConnection {
    pub async fn connect(token: &str) -> Result<Self> {
        let url = format!("{WS_URL}/ws?token={token}");
        let (ws, _response) = tokio_tungstenite::connect_async(&url)
            .await
            .context("failed to connect to websocket")?;

        let (mut sink, mut stream) = ws.split();
        let (event_tx, mut event_rx) = mpsc::unbounded_channel::<ClientEvent>();

        tokio::spawn(async move {
            loop {
                tokio::select! {
                    // client -> server: forward events callers queued via `send`.
                    queued = event_rx.recv() => match queued {
                        Some(event) => {
                            if send_event(&mut sink, &event).await.is_err() {
                                break;
                            }
                        }
                        // All handles dropped
                        None => break,
                    },
                    // server -> client: decode and print server pushes.
                    message = stream.next() => match message {
                        Some(Ok(Message::Text(text))) => match ServerEvent::decode(&text) {
                            Some(event) => println!("event: {event:?}"),
                            None => println!("frame: {text}"),
                        },
                        Some(Ok(Message::Close(_))) | None => break,
                        Some(Ok(_)) => {}
                        Some(Err(_)) => break,
                    },
                }
            }
        });

        Ok(Self { event_tx })
    }

    pub fn send(&self, event: ClientEvent) -> Result<()> {
        self.event_tx
            .send(event)
            .context("websocket connection closed")
    }
}

async fn send_event<S>(sink: &mut S, event: &ClientEvent) -> Result<()>
where
    S: SinkExt<Message> + Unpin,
    S::Error: std::error::Error + Send + Sync + 'static,
{
    let json = serde_json::to_string(event)?;
    sink.send(Message::Text(json.into()))
        .await
        .context("failed to send websocket event")?;
    Ok(())
}
