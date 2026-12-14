import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Doc text is untrusted: raw HTML stays off, and images are dropped so a doc cannot
// make a reader's browser call another server.
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
