import { Editor, Node, Transforms, type BaseEditor } from "slate";
import { Slate, Editable, ReactEditor } from "slate-react";
import {
  useCallback,
  useEffect,
  type Dispatch,
  type KeyboardEvent,
  type SetStateAction,
} from "react";
import { useTyping } from "../hooks/useTyping";
import { useChatStore } from "../stores/useChatStore";
import { useAuthStore } from "../stores/useAuthStore";
import { useUIStore } from "../stores/useUIStore";
import type { HistoryEditor } from "slate-history";

interface Props {
  editor: BaseEditor & ReactEditor & HistoryEditor;
  setAttachments: Dispatch<SetStateAction<File[]>>;
  isUploading: boolean;
  sendMessage: () => Promise<void>;
}

export default function SlateEditor({
  editor,
  setAttachments,
  isUploading,
  sendMessage,
}: Props) {
  const replyingMessageId = useUIStore((state) => state.replyingMessageId);
  const user = useAuthStore((state) => state.user);

  const isTouchPrimary =
    typeof window !== "undefined" &&
    window.matchMedia("(hover: none) and (pointer: coarse)").matches;

  const editingMessageId = useUIStore((state) => state.editingMessageId);
  const setEditingMessageId = useUIStore((state) => state.setEditingMessageId);
  const clearReplyingMessage = useUIStore((state) => state.clearReplyingMessage);

  const currentMessageContext = useUIStore(
    (state) => state.currentMessageContext,
  );
  const setCurrentMessageContext = useUIStore(
    (state) => state.setCurrentMessageContext,
  );

  const { notifyTyping } = useTyping();

  useEffect(() => {
    if (replyingMessageId !== null) {
      ReactEditor.focus(editor);
      const endPoint = Editor.end(editor, []);
      Transforms.select(editor, endPoint);
    }
  }, [replyingMessageId, editor]);

  const onPaste = useCallback(
    (event: React.ClipboardEvent<HTMLDivElement>) => {
      const { files } = event.clipboardData;

      if (files && files.length > 0) {
        // Stop Slate from trying to render the image as inline text/HTML
        event.preventDefault();

        const pastedFiles = Array.from(files);

        if (pastedFiles.length > 0) {
          setAttachments((prev) => [...prev, ...pastedFiles]);
        }
      }
    },
    [setAttachments],
  );

  const handleKeyDownEvent = async (event: KeyboardEvent) => {
    // Never handle CJK IME input
    const native = "nativeEvent" in event ? event.nativeEvent : event;
    if (native.isComposing) return;

    if (event.key === "Escape") {
      if (editingMessageId == null && replyingMessageId == null) return;

      event.preventDefault();

      if (editingMessageId != null) {
        Transforms.delete(editor, {
          at: {
            anchor: Editor.start(editor, []),
            focus: Editor.end(editor, []),
          },
        });
      }

      setEditingMessageId(null);
      clearReplyingMessage();
      setCurrentMessageContext(0);
      return;
    }

    // We have to use event.code because otherwise
    // the option+numbers get interpreted as special chars on macos.
    const CONTEXT_BY_CODE = new Map([
      ["Digit1", 1],
      ["Digit2", 2],
      ["Digit3", 3],
      ["Digit0", 0],
    ]);

    // If we're pressing 1/2/3/4/5
    const context = CONTEXT_BY_CODE.get(event.code);
    if (event.altKey && context !== undefined) {
      event.preventDefault();
      if (context === currentMessageContext) {
        setCurrentMessageContext(0);
        return;
      }
      setCurrentMessageContext(context);
    }

    // CTRL + Y
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "y"
    ) {
      event.preventDefault();
      editor.redo();
      return;
    }

    // CTRL + SHIFT + Z
    if (
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === "z"
    ) {
      event.preventDefault();
      editor.redo();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      editor.insertText("\t");
      return;
    }

    if (event.key === "Enter") {
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      if (event.shiftKey || isTouchPrimary) {
        event.preventDefault();
        editor.insertText("\n");
        return;
      }

      event.preventDefault();
      await sendMessage();
      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      await sendMessage();
    } else if (event.key === "Enter" && event.shiftKey) {
      event.preventDefault();
      editor.insertText("\n");
    }

    if (event.key === "ArrowUp") {
      const text = Node.string(editor);

      if (text.length === 0) {
        event.preventDefault();

        if (!user) return;

        const currentMessages = useChatStore.getState().messages;

        const userMessages = currentMessages.filter(
          (m) => m.sender_id === user.id,
        );
        const lastMessage = userMessages[userMessages.length - 1];

        if (lastMessage) {
          setEditingMessageId(lastMessage.id);
        }
      }
      return;
    }
  };

  return (
    <div className="flex flex-row items-start gap-2 w-full max-h-48 overflow-y-auto px-2">
      <div className="flex-1 min-w-0">
        <Slate
          editor={editor}
          onChange={() => {
            const isAstChange = editor.operations.some(
              (op) => op.type !== "set_selection",
            );
            if (isAstChange) {
              notifyTyping();
            }
          }}
          initialValue={[
            {
              type: "paragraph",
              children: [{ text: "" }],
            },
          ]}
        >
          <Editable
            onPaste={onPaste}
            onKeyDown={handleKeyDownEvent}
            className="outline-none w-full wrap-break-word"
            placeholder={
              isUploading ? "Uploading attachments..." : "Enter a message..."
            }
            readOnly={isUploading}
            enterKeyHint="enter"
          />
        </Slate>
      </div>
    </div>
  );
}
