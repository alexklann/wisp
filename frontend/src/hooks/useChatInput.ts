import { useCallback, useState } from "react";
import { Editor, Node, Transforms, createEditor } from "slate";
import { withReact, ReactEditor } from "slate-react";
import { useWebsocket } from "./useWebsocket";
import { useAuthStore } from "../stores/useAuthStore";
import { uploadFileWithProgress } from "../lib/UploadFileWithProgress";
import { useChatStore } from "../stores/useChatStore";
import { useUIStore } from "../stores/useUIStore";
import { withHistory } from "slate-history";

export function useChatInput() {
  const { socket } = useWebsocket();
  const [editor] = useState(() => withReact(withHistory(createEditor())));
  const activeChannelId = useChatStore((state) => state.activeChannelId);

  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);

  const editingMessageId = useUIStore((state) => state.editingMessageId);
  const setEditingMessageId = useUIStore((state) => state.setEditingMessageId);

  const [attachments, setAttachments] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>(
    {},
  );
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const replyingMessageId = useUIStore((state) => state.replyingMessageId);
  const clearReplyingMessage = useUIStore(
    (state) => state.clearReplyingMessage,
  );
  const currentMessageContext = useUIStore(
    (state) => state.currentMessageContext,
  );

  const sendMessageDefault = async (text: string, socket: WebSocket) => {
    setIsUploading(true);

    try {
      let attachmentIds: string[] = [];

      if (attachments.length > 0 && token) {
        const uploadPromises = attachments.map((file) =>
          uploadFileWithProgress(file, token, (percent) => {
            setUploadProgress((prev) => ({ ...prev, [file.name]: percent }));
          }),
        );

        const uploadResults = await Promise.all(uploadPromises);
        attachmentIds = uploadResults.map((res) => res.id);
      }

      socket.send(
        JSON.stringify({
          type: "sendMessage",
          channel_id: activeChannelId,
          content: text,
          attachment_ids: attachmentIds,
          reply_to_id: replyingMessageId,
          context: currentMessageContext,
        }),
      );

      Transforms.delete(editor, {
        at: {
          anchor: Editor.start(editor, []),
          focus: Editor.end(editor, []),
        },
      });

      editor.history.undos = [];
      editor.history.redos = [];

      clearReplyingMessage();
      setAttachments([]);
      setUploadProgress({});
    } catch (error) {
      console.error("Failed to upload attachments:", error);
    } finally {
      setIsUploading(false);
    }
  };

  const sendMessageEdit = async (text: string) => {
    try {
      const response = await fetch(`/api/messages/${editingMessageId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: text,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to edit message");
      }

      setEditingMessageId(null);
      Transforms.delete(editor, {
        at: {
          anchor: Editor.start(editor, []),
          focus: Editor.end(editor, []),
        },
      });

      editor.history.undos = [];
      editor.history.redos = [];

      clearReplyingMessage();
      setAttachments([]);
    } catch (error) {
      console.error(error);
    }
  };

  const sendMessage = async () => {
    const text = editor.children.map((node) => Node.string(node)).join("\n");
    if (text.trim().length === 0 && attachments.length === 0) return;
    if (!socket || !user || isUploading) return;

    if (editingMessageId) {
      await sendMessageEdit(text);
    } else {
      await sendMessageDefault(text, socket);
    }
  };

  const insertEmoji = useCallback(
    (emojiId: string) => {
      Transforms.insertText(editor, `:emoji_${emojiId}: `);
      ReactEditor.focus(editor);
    },
    [editor],
  );

  const removeAttachment = (fileNameToRemove: string) => {
    setAttachments((prev) => prev.filter((f) => f.name !== fileNameToRemove));
  };

  const focusEditor = () => {
    ReactEditor.focus(editor);
  };

  return {
    editor,
    attachments,
    setAttachments,
    removeAttachment,
    insertEmoji,
    sendMessage,
    isUploading,
    uploadProgress,
    focusEditor,
  };
}
