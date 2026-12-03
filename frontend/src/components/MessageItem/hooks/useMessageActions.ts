import { showGenericToast } from "../../../lib/customToast";
import { useWebsocket } from "../../../hooks/useWebsocket";
import { useChatStore } from "../../../stores/useChatStore";
import { useUIStore } from "../../../stores/useUIStore";
import type Message from "../../../types/message";

export function useMessageActions() {
  const { socket } = useWebsocket();
  const activeChannelId = useChatStore((state) => state.activeChannelId);

  const setReplyingMessageId = useUIStore(
    (state) => state.setReplyingMessageId,
  );

  async function pinMessage(message: Message) {
    if (!socket || !activeChannelId) return message.is_pinned;

    const nextPinned = !message.is_pinned;

    socket.send(
      JSON.stringify({
        type: "pinMessage",
        channel_id: activeChannelId,
        message_id: message.id,
        status: nextPinned,
      }),
    );

    showGenericToast({
      title: "Message Pinned",
      description: `Successfully ${!nextPinned ? "unpinned" : "pinned"} message!`,
    });

    return nextPinned;
  }

  async function deleteMessage({ messageId }: { messageId: number }) {
    if (!socket || !activeChannelId) return;

    socket.send(
      JSON.stringify({
        type: "deleteMessage",
        channel_id: activeChannelId,
        message_id: messageId,
      }),
    );
  }

  async function setMessageContext({
    messageId,
    contextNumber,
  }: {
    messageId: number;
    contextNumber: number;
  }) {
    if (!socket || !activeChannelId) return;

    socket.send(
      JSON.stringify({
        type: "messageContextChanged",
        channel_id: activeChannelId,
        message_id: messageId,
        message_context: contextNumber,
      }),
    );
  }

  function setReplyingMessage(message: Message) {
    setReplyingMessageId(message.id);
  }

  return {
    pinMessage,
    deleteMessage,
    setReplyingMessage,
    setMessageContext,
  };
}
