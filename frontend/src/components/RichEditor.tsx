"use client";
import React, { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { Bold, Italic, Underline as UnderlineIcon, Heading1, Heading2, List, ListOrdered, Pilcrow } from "lucide-react";

interface Props { contentHtml: string; editable: boolean; onChangeHtml: (html: string) => void; }

export default function RichEditor({ contentHtml, editable, onChangeHtml }: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] } }), Underline],
    content: contentHtml || "<p></p>",
    editable,
    onUpdate: ({ editor: ed }) => onChangeHtml(ed.getHTML()),
    editorProps: {
      attributes: {
        class: "min-h-[400px] w-full focus:outline-none px-8 py-6 text-slate-800 leading-relaxed [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:mb-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_p]:mb-2",
      },
    },
  });

  useEffect(() => { editor?.setEditable(editable); }, [editor, editable]);
  useEffect(() => {
    if (!editor) return;
    if ((contentHtml || "<p></p>") !== editor.getHTML()) {
      editor.commands.setContent(contentHtml || "<p></p>", { emitUpdate: false });
    }
  }, [editor, contentHtml]);

  if (!editor) return <div className="p-8 text-sm text-slate-400">Loading editor...</div>;

  const cls = (active: boolean) =>
    `inline-flex items-center justify-center rounded px-2.5 py-1.5 text-sm border transition ${
      active ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
    } disabled:opacity-40`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2">
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleBold().run()} className={cls(editor.isActive("bold"))}><Bold className="h-4 w-4" /></button>
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleItalic().run()} className={cls(editor.isActive("italic"))}><Italic className="h-4 w-4" /></button>
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleUnderline().run()} className={cls(editor.isActive("underline"))}><UnderlineIcon className="h-4 w-4" /></button>
        <div className="mx-1 h-5 w-px bg-slate-300" />
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} className={cls(editor.isActive("heading", { level: 1 }))}><Heading1 className="h-4 w-4" /></button>
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={cls(editor.isActive("heading", { level: 2 }))}><Heading2 className="h-4 w-4" /></button>
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().setParagraph().run()} className={cls(editor.isActive("paragraph"))}><Pilcrow className="h-4 w-4" /></button>
        <div className="mx-1 h-5 w-px bg-slate-300" />
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleBulletList().run()} className={cls(editor.isActive("bulletList"))}><List className="h-4 w-4" /></button>
        <button type="button" disabled={!editable} onClick={() => editor.chain().focus().toggleOrderedList().run()} className={cls(editor.isActive("orderedList"))}><ListOrdered className="h-4 w-4" /></button>
        {!editable && <span className="ml-auto rounded-full bg-amber-100 px-3 py-0.5 text-xs font-medium text-amber-800">View-only access</span>}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
