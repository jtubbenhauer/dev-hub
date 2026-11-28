import React, { memo, useState, useCallback, useContext } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeHighlight from "rehype-highlight";
import { Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  isCodePath,
  FilePathCode,
  FilePathLink,
  parseFileLinkHref,
} from "@/components/chat/file-path-code";
import { PrBadge } from "@/components/chat/pr-badge";
import { parsePrReferences } from "@/lib/pr-mention";

const InsideAnchorContext = React.createContext(false);

// The default transform blanks hrefs like file:///... or foo.md:12 (they look
// like unknown protocols), which made file links point at the current page.
// FilePathLink re-sanitises any href it does not render as a file link.
function keepLocalFileHrefs(url: string, key: string): string {
  if (key === "href" && parseFileLinkHref(url) !== null) return url;
  return defaultUrlTransform(url);
}

function renderPrBadges(
  text: string,
  owner: string,
  repo: string,
): React.ReactNode[] {
  const refs = parsePrReferences(text);
  if (refs.length === 0) return [text];

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  for (const ref of refs) {
    if (ref.startIndex > cursor) {
      nodes.push(text.slice(cursor, ref.startIndex));
    }
    nodes.push(
      <PrBadge
        key={ref.startIndex}
        prNumber={ref.number}
        owner={owner}
        repo={repo}
      />,
    );
    cursor = ref.endIndex;
  }
  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes;
}

export interface ChatMarkdownProps {
  content: string;
  variant?: "default" | "bubble";
  owner?: string;
  repo?: string;
}

export const ChatMarkdownRenderer = memo(function ChatMarkdownRenderer({
  content,
  variant = "default",
  owner,
  repo,
}: ChatMarkdownProps) {
  const isBubble = variant === "bubble";

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkBreaks]}
      rehypePlugins={isBubble ? [] : [rehypeHighlight]}
      urlTransform={keepLocalFileHrefs}
      components={{
        pre({ children, ...props }) {
          return (
            <div className="overflow-x-auto">
              <pre
                {...props}
                className={cn(
                  props.className,
                  isBubble
                    ? "user-bubble-pre rounded-md p-3"
                    : "group/code relative",
                )}
              >
                {!isBubble && (
                  <CopyButton
                    content={extractCodeFromPre(children)}
                    className="absolute top-2 right-2 z-10"
                  />
                )}
                {children}
              </pre>
            </div>
          );
        },
        table({ children, ...props }) {
          return (
            <div className="overflow-x-auto">
              <table {...props}>{children}</table>
            </div>
          );
        },
        p({ children }) {
          if (!owner || !repo) {
            return <p>{children}</p>;
          }
          const processedChildren = React.Children.map(children, (child) => {
            if (typeof child === "string") {
              return renderPrBadges(child, owner, repo);
            }
            return child;
          });
          return <p>{processedChildren}</p>;
        },
        a({ children, ...props }) {
          return (
            <InsideAnchorContext.Provider value={true}>
              <FilePathLink {...props}>{children}</FilePathLink>
            </InsideAnchorContext.Provider>
          );
        },
        code: (codeProps) => (
          <CodeRenderer {...codeProps} isBubble={isBubble} />
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
});

function CodeRenderer({
  children,
  className,
  isBubble,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  isBubble: boolean;
}) {
  const isInline = !className;
  const isInsideAnchor = useContext(InsideAnchorContext);
  if (isInline) {
    const text =
      typeof children === "string" ? children : String(children ?? "");
    if (!isBubble && !isInsideAnchor && isCodePath(text)) {
      return <FilePathCode text={text}>{children}</FilePathCode>;
    }
    return (
      <code
        className={cn(
          "rounded px-1.5 py-0.5 font-mono text-sm",
          isBubble ? "user-bubble-code" : "bg-muted",
        )}
        {...props}
      >
        {children}
      </code>
    );
  }
  return (
    <code className={className} {...props}>
      {children}
    </code>
  );
}

function CopyButton({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = useCallback(() => {
    // The Clipboard API is missing on plain-HTTP origins.
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(content).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  }, [content]);

  return (
    <Button
      size="icon-xs"
      variant="ghost"
      onClick={handleCopy}
      className={cn(
        "opacity-0 transition-opacity group-hover/code:opacity-100",
        className,
      )}
    >
      {isCopied ? <Check className="size-3" /> : <Copy className="size-3" />}
    </Button>
  );
}

function extractCodeFromPre(children: React.ReactNode): string {
  if (typeof children === "string") return children;
  if (Array.isArray(children)) return children.map(extractCodeFromPre).join("");
  if (
    children &&
    typeof children === "object" &&
    "props" in children &&
    children.props
  ) {
    return extractCodeFromPre(
      (children.props as { children?: React.ReactNode }).children,
    );
  }
  return "";
}
