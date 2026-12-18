"use client";

import { useEffect, useRef, useState } from "react";

// The opaque frame cannot read Studio cookies or fetch resources from the diagram.
function frameDocument(source: string) {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  const text = source.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return `<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'">
<style>:root{color-scheme:light dark}body{margin:0;text-align:center}svg{max-width:100%;height:auto}pre{white-space:pre-wrap;text-align:left}@media(prefers-color-scheme:dark){body{color:white;background:#141414}}</style>
</head><body><pre>${text}</pre>
<script nonce="${nonce}" src="/studio-mermaid.min.js"></script>
<script nonce="${nonce}">
(async () => {
  const source = document.querySelector('pre').textContent;
  const report = () => parent.postMessage({diagramHeight: document.body.offsetHeight}, '*');
  try {
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',suppressErrorRendering:true,
      theme:matchMedia('(prefers-color-scheme:dark)').matches?'dark':'default'});
    const result = await mermaid.render('chart', source);
    document.body.innerHTML = result.svg;
  } catch {
    const pre = document.createElement('pre');
    pre.textContent = source;
    document.body.replaceChildren(pre);
  }
  new ResizeObserver(report).observe(document.body);
  report();
})();
</script></body></html>`;
}

export function Diagram({ source }: { source: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [doc, setDoc] = useState("");
  useEffect(() => {
    function resize(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || !frame.current) return;
      const height = event.data?.diagramHeight;
      if (Number.isFinite(height))
        frame.current.height = String(Math.max(48, Math.min(1500, height + 8)));
    }
    window.addEventListener("message", resize);
    setDoc(frameDocument(source));
    return () => window.removeEventListener("message", resize);
  }, [source]);
  if (!doc || source.length > 50000 || /^\s*(?:---|%%\{)/m.test(source)) return <pre>{source}</pre>;
  return (
    <iframe
      ref={frame}
      loading="lazy"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      title="Mermaid"
      className="w-full"
      srcDoc={doc}
    />
  );
}
