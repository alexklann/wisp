use anyhow::Context;
use wisp_socket::{ClientEvent, WebSocketConnection};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    println!("wisp_cli");

    let token = wisp_socket::login().await.context("failed to log in")?;
    println!("Logged in");

    let ws = WebSocketConnection::connect(&token).await?;

    ws.send(ClientEvent::Ping)?;

    tokio::signal::ctrl_c().await?;
    Ok(())
}
