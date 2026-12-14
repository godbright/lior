import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * A model's answer. It can be steered by text inside a doc, so the only links are our own
 * citations: anything else is shown as words, and images are dropped.
 */
export function Answer({ text, sources }: { text: string; sources: { href: string; title: string }[] }) {
  const linked = text.replace(/\[(\d+)\](?![(:])/g, (whole, n) => (sources[n - 1] ? `[\\[${n}\\]](#cite-${n})` : whole));
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={{
          a({ href, children }) {
            const source = sources[Number(/^#cite-(\d+)$/.exec(href ?? "")?.[1]) - 1];
            return source ? <Link href={source.href} title={source.title}>{children}</Link> : <span>{children}</span>;
          },
        }}
      >
        {linked}
      </ReactMarkdown>
    </div>
  );
}
