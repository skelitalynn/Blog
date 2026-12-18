"use client";

import { useLayoutEffect, useRef, useMemo, useImperativeHandle, type Ref } from "react";
import { startCompletion } from "@codemirror/autocomplete";
import { Compartment, EditorState, Transaction } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { HighlightStyle, syntaxHighlighting, indentOnInput } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { formulas } from "./syntax";
import { live, editorFocus } from "./decorations";
import { actions, formatting } from "./actions";
import "./live.css";

type Props = {
  openInsert: Ref<() => void>;
  value: string;
  source: boolean;
  busy: boolean;
  change: (body: string) => void;
  save: () => void;
  upload: (files: File[], position: number) => void;
};

const mode = new Compartment(),
  lock = new Compartment();
const editable = (busy: boolean) => [EditorState.readOnly.of(busy), EditorView.editable.of(!busy)];
const colors = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.modifier, tags.operatorKeyword],
    class: "md-keyword",
  },
  { tag: [tags.string, tags.regexp, tags.attributeValue], class: "md-string" },
  {
    tag: [tags.number, tags.bool, tags.typeName, tags.function(tags.variableName)],
    class: "md-value",
  },
  { tag: tags.comment, class: "md-comment" },
]);

export default function LiveEditor(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>();
  useImperativeHandle(props.openInsert, () => () => {
    const view = editor.current;
    if (!view || view.state.readOnly) return;
    view.focus();
    view.dispatch({ scrollIntoView: true, effects: editorFocus.of(true) });
    startCompletion(view);
  }, []);
  const latest = useRef(props);
  const picker = useRef<HTMLInputElement>(null);
  const position = useRef(0);
  const rich = useMemo(
    () => [
      live,
      actions((pos) => {
        position.current = pos;
        picker.current?.click();
      }),
    ],
    [],
  );

  useLayoutEffect(() => {
    const initial = latest.current;
    const view = new EditorView({
      parent: host.current!,
      doc: initial.value,
      extensions: [
        EditorView.contentAttributes.of({
          "aria-label": "Markdown 正文",
          spellcheck: "false",
        }),
        EditorView.lineWrapping,
        placeholder("开始写作…"),
        history(),
        indentOnInput(),
        markdown({
          base: markdownLanguage,
          codeLanguages: languages,
          extensions: [formulas],
          completeHTMLTags: false,
        }),
        syntaxHighlighting(colors),
        formatting,
        lock.of(editable(initial.busy)),
        mode.of(initial.source ? [] : rich),
        keymap.of([
          {
            key: "Mod-s",
            run: () => {
              latest.current.save();
              return true;
            },
          },
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorState.transactionFilter.of((tr) => (tr.docChanged && tr.newDoc.length > 120000 ? [] : tr)),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !update.transactions.some((tr) => tr.annotation(Transaction.remote)))
            latest.current.change(update.state.doc.toString());
        }),
        EditorView.domEventHandlers({
          paste(e, view) {
            if (!e.clipboardData?.files.length) return false;
            latest.current.upload(Array.from(e.clipboardData.files), view.state.selection.main.from);
            return true;
          },
          dragover(e) {
            return !!e.dataTransfer?.types.includes("Files");
          },
          drop(e, view) {
            if (!e.dataTransfer?.files.length) return false;
            latest.current.upload(
              Array.from(e.dataTransfer.files),
              view.posAtCoords({ x: e.clientX, y: e.clientY }) ?? view.state.selection.main.from,
            );
            return true;
          },
        }),
      ],
    });
    editor.current = view;
    return () => {
      view.destroy();
      editor.current = undefined;
    };
  }, [rich]);
  useLayoutEffect(() => {
    const view = editor.current!;
    const prev = latest.current;
    latest.current = props;
    if (prev.busy !== props.busy) view.dispatch({ effects: lock.reconfigure(editable(props.busy)) });
    if (prev.source !== props.source)
      view.dispatch({
        effects: mode.reconfigure(props.source ? [] : rich),
      });
    if (prev.value !== props.value && view.state.doc.toString() !== props.value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: props.value },
        annotations: Transaction.remote.of(true),
      });
    }
  });
  return (
    <div className={"md-editor" + (props.source ? " md-source" : "")}>
      <div ref={host} />
      <input
        hidden
        type="file"
        multiple
        accept="image/*"
        ref={picker}
        onChange={(e) => {
          props.upload(Array.from(e.target.files ?? []), position.current);
          e.target.value = "";
        }}
      />
    </div>
  );
}
