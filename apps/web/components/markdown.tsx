import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Doc text is untrusted: raw HTML stays off, and images are dropped so a doc cannot
 * make a reader's browser call another server. `link` may rewrite or refuse an address.
 */
export function Markdown({ children, link }: { children: string; link?: (href: string) => string | undefined }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        skipHtml
        components={link && {
          a({ href, children }) {
            const to = link(href ?? "");
            return to ? <a href={to}>{children}</a> : <span>{children}</span>;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
