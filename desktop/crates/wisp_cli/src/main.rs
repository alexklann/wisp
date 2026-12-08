use anyhow::Context;
use keyring::{Entry, Error};
use wisp_socket::{ClientEvent, WebSocketConnection};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    println!("wisp_cli");

    // Use hard-coded values if in debug mode
    let token = if cfg!(debug_assertions) {
        wisp_socket::login().await.context("failed to log in")?
    } else {
        match Entry::new("wisp", "client-token")?.get_password() {
            Ok(token) => token,
            Err(Error::NoEntry) => {
                let token = wisp_socket::login().await.context("failed to log in")?;
                Entry::new("wisp", "client-token")?.set_password(&token)?;
                token
            }
            Err(err) => return Err(err.into()),
        }
    };

    println!("token: {token}");

    let ws = WebSocketConnection::connect(&token).await?;

    ws.send(ClientEvent::Ping)?;

    tokio::signal::ctrl_c().await?;
    Ok(())
}
