import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

interface FeedbackMarkdownProps {
  readonly markdown: string;
}

// raw HTML은 렌더하지 않는다(react-markdown 기본값). rehype-raw를 추가하지 말 것.
const components: Components = {
  h1: ({ children }) => <h1 className="mt-4 mb-2 text-2xl font-black text-white first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-4 mb-2 text-xl font-bold text-white first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-3 mb-1.5 text-lg font-bold text-gray-100 first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-2 pl-5 list-disc space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 pl-5 list-decimal space-y-1">{children}</ol>,
  a: ({ href = "", children }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-cyan-300 underline underline-offset-2">
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-4 border-white/20 pl-3 text-gray-400">{children}</blockquote>
  ),
  code: ({ children }) => <code className="rounded bg-white/10 px-1 py-0.5 text-[0.9em]">{children}</code>,
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-sm [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-white/15 bg-white/5 px-2 py-1 text-left">{children}</th>,
  td: ({ children }) => <td className="border border-white/15 px-2 py-1">{children}</td>,
  hr: () => <hr className="my-3 border-white/10" />,
};

export function FeedbackMarkdown({ markdown }: FeedbackMarkdownProps) {
  return (
    <div className="text-base text-gray-200 wrap-break-word">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
