import { useCallback, useState, useEffect, useRef } from "react";
import { useDropzone } from "react-dropzone";
import SlateEditor from "../SlateEditor";
import AttachmentDrawer from "../AttachmentDrawer";
import { useChatInput } from "@/hooks/useChatInput";
import { useUIStore } from "@/stores/useUIStore";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import { Editor, Transforms } from "slate";
import PaperplaneIcon from "@/icons/PaperplaneIcon";
import MESSAGE_CONTEXT_COLORS from "@/lib/contextColors";
import { chatFocus } from "@/lib/chatFocus";
import { ReactEditor } from "slate-react";
import PlusIcon from "@/icons/PlusIcon";
import { useClickOutside } from "@/hooks/useClickOutside";
import ContextList from "./components/ContextList";
import ColorList from "./components/ColorList";
import { useChatStore } from "@/stores/useChatStore";

const EMOJI_LIST = [
  "😀",
  "😁",
  "🫢",
  "😱",
  "🫪",
  "😼",
  "😺",
  "💩",
  "🦊",
  "🐻",
  "🐨",
  "💡",
  "💹",
  "🔍",
  "🧸",
];

export default function ChatInput({
  chatInputHook,
}: {
  chatInputHook: ReturnType<typeof useChatInput>;
}) {
  const {
    editor,
    attachments,
    setAttachments,
    removeAttachment,
    sendMessage,
    isUploading,
    uploadProgress,
    focusEditor,
  } = chatInputHook;

  chatFocus.current = focusEditor;

  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);
  const [emojiButtonIndex, setEmojiButtonIndex] = useState<number>(0);
  const [showColorList, setShowColorList] = useState<boolean>(false);
  const [showContextList, setShowContextList] = useState<boolean>(false);

  const setReplyingMessageId = useUIStore(
    (state) => state.setReplyingMessageId,
  );

  const setCurrentMessageContext = useUIStore(
    (state) => state.setCurrentMessageContext,
  );

  const currentMessageContext = useUIStore(
    (state) => state.currentMessageContext,
  );

  const messages = useChatStore((state) => state.messages);

  const replyingMessageId = useUIStore((state) => state.replyingMessageId);
  const replyingMessage = messages.filter((m) => m.id === replyingMessageId);
  const editingMessageId = useUIStore((state) => state.editingMessageId);
  const setEditingMessageId = useUIStore((state) => state.setEditingMessageId);
  const editingMessage = messages.filter((m) => m.id === editingMessageId);

  const clearReplyingMessage = useUIStore(
    (state) => state.clearReplyingMessage,
  );

  useEffect(() => {
    if (editingMessageId == null) return;

    const message = useChatStore
      .getState()
      .messages.find((m) => m.id === editingMessageId);

    if (!message) return;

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

    setCurrentMessageContext(message.context ?? 0);
    Transforms.insertText(editor, message.content ?? "");
  }, [editingMessageId, editor, clearReplyingMessage, setAttachments]);

  const pickerRef = useRef<HTMLDivElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);

  const colorMenuRef = useRef<HTMLDivElement>(null);
  useClickOutside(colorMenuRef, showColorList, () => setShowColorList(false));

  const contextMenuRef = useRef<HTMLDivElement>(null);
  useClickOutside(contextMenuRef, showContextList, () =>
    setShowContextList(false),
  );

  const lastSelectionRef = useRef(editor.selection);

  const onEmojiButtonClick = () => {
    lastSelectionRef.current = editor.selection;
    setShowEmojiPicker((v) => !v);
  };

  useEffect(() => {
    if (!showEmojiPicker) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (pickerRef.current?.contains(target)) return;
      if (emojiButtonRef.current?.contains(target)) return;
      setShowEmojiPicker(false);
    };

    const id = requestAnimationFrame(() =>
      document.addEventListener("mousedown", handleMouseDown),
    );

    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [showEmojiPicker]);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      setAttachments((prev) => [...prev, ...acceptedFiles]);
    },
    [setAttachments],
  );

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open: openFilePicker,
  } = useDropzone({
    onDrop,
    noClick: true,
  });

  const onEmojiSelect = (e: any) => {
    const emoji: string = e.native;

    ReactEditor.focus(editor);

    if (editor.selection == null) {
      Transforms.select(
        editor,
        lastSelectionRef.current ?? Editor.end(editor, []),
      );
    }

    Transforms.insertText(editor, emoji);

    const caret = editor.selection?.anchor;

    setShowEmojiPicker(false);

    requestAnimationFrame(() => {
      ReactEditor.focus(editor);
      if (caret) Transforms.select(editor, caret);
    });
  };

  const removeReply = () => {
    setReplyingMessageId(null);
    setCurrentMessageContext(0);
  };

  const stopEditing = () => {
    setEditingMessageId(null);
    setCurrentMessageContext(0);

    Transforms.delete(editor, {
      at: {
        anchor: Editor.start(editor, []),
        focus: Editor.end(editor, []),
      },
    });
  };

  return (
    <div className="relative flex flex-col gap-2">
      {showEmojiPicker && (
        <div
          ref={pickerRef}
          className="absolute bottom-0 -translate-y-16 right-0"
        >
          <Picker data={data} onEmojiSelect={onEmojiSelect} />
        </div>
      )}

      <div
        {...getRootProps()}
        className="relative bg-surface text-white border border-stroke rounded-lg"
        style={
          currentMessageContext > 0
            ? { borderColor: MESSAGE_CONTEXT_COLORS[currentMessageContext] }
            : undefined
        }
      >
        <input {...getInputProps()} />
        {isDragActive && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 text-subtitle font-bold font-sans-code">
            Drop files to attach...
          </div>
        )}
        <AttachmentDrawer
          attachments={attachments}
          removeAttachment={removeAttachment}
          isUploading={isUploading}
          uploadProgress={uploadProgress}
        />
        {replyingMessageId && (
          <div
            onClick={() => {
              removeReply();
              focusEditor();
            }}
            title="Stop replying"
            className="flex flex-row gap-2 items-center text-sm px-2 py-1 border-b border-stroke hover:line-through cursor-pointer"
          >
            <span className="shrink-0">Replying to:</span>
            <div className="flex flex-row gap-1 px-2 py-1 border border-stroke rounded-lg min-w-0">
              <span className="font-bold shrink-0">
                {replyingMessage[0].sender_username}:
              </span>
              <span className="flex-1 truncate">
                {replyingMessage[0].content &&
                replyingMessage[0].content.length > 0
                  ? replyingMessage[0].content
                  : replyingMessage[0].attachments.length > 0
                    ? "[Attachment]"
                    : "Message not found"}
              </span>
            </div>
          </div>
        )}

        {editingMessageId && (
          <div
            onClick={() => {
              stopEditing();
              focusEditor();
            }}
            title="Stop edit"
            className="flex flex-row gap-2 items-center text-sm px-2 py-1 border-b border-stroke hover:line-through cursor-pointer"
          >
            <span className="shrink-0">Editing:</span>
            <div className="flex flex-row gap-1 px-2 py-1 border border-stroke rounded-lg min-w-0">
              <span className="font-bold shrink-0">
                {editingMessage[0].sender_username}:
              </span>
              <span className="flex-1 truncate">
                {editingMessage[0].content &&
                editingMessage[0].content.length > 0
                  ? editingMessage[0].content
                  : editingMessage[0].attachments.length > 0
                    ? "[Attachment]"
                    : "Message not found"}
              </span>
            </div>
          </div>
        )}

        <div className="relative flex flex-col items-center p-2 gap-1">
          <SlateEditor
            editor={editor}
            setAttachments={setAttachments}
            isUploading={isUploading}
            sendMessage={sendMessage}
          />
          <div className="flex flex-row gap-1 w-full">
            <div ref={contextMenuRef} className="relative shrink-0 h-8">
              <ContextList
                openFilePicker={openFilePicker}
                showContextList={showContextList}
                setShowContextList={setShowContextList}
              />
              <button
                title="More"
                className="flex items-center justify-center h-8 aspect-square hover:bg-white/5 rounded-lg cursor-pointer"
                onClick={() => setShowContextList((v) => !v)}
              >
                <PlusIcon className="text-white w-5 aspect-square" />
              </button>
            </div>
            <div ref={colorMenuRef} className="relative shrink-0 h-8">
              <ColorList
                showColorList={showColorList}
                setShowColorList={setShowColorList}
              />
              <button
                title="Change Context"
                className="flex items-center justify-center h-8 aspect-square hover:bg-white/5 rounded-lg cursor-pointer p-2"
                onClick={() => setShowColorList((v) => !v)}
              >
                <div
                  className="w-full h-full border-2 border-stroke rounded-full"
                  style={{
                    backgroundColor:
                      MESSAGE_CONTEXT_COLORS[currentMessageContext],
                  }}
                ></div>
              </button>
            </div>
            <div className="flex flex-row gap-2 ml-auto">
              <button
                ref={emojiButtonRef}
                className="group flex items-center justify-center h-8 aspect-square hover:bg-white/5 rounded-lg cursor-pointer"
                onClick={onEmojiButtonClick}
                onMouseLeave={() =>
                  setEmojiButtonIndex(
                    (emojiButtonIndex + 1) % EMOJI_LIST.length,
                  )
                }
              >
                <span className="grayscale transition-transform duration-100 ease-in-out">
                  {EMOJI_LIST[emojiButtonIndex]}
                </span>
              </button>
              <button
                className="flex items-center justify-center h-8 rounded-md aspect-square hover:bg-white/5 cursor-pointer"
                onClick={async () => {
                  await sendMessage();
                  focusEditor();
                }}
              >
                <PaperplaneIcon className="text-white w-4 aspect-square" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
