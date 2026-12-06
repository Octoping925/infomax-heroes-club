import Link from "next/link";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { slugifyGuideHeading } from "./guide-content";
import styles from "./guide.module.css";

interface GuideArticleProps {
  readonly markdown: string;
}

function getText(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }

  if (Array.isArray(children)) {
    return children.map(getText).join("");
  }

  if (children && typeof children === "object" && "props" in children) {
    return getText((children as { props: { children?: ReactNode } }).props.children);
  }

  return "";
}

const markdownComponents: Components = {
  h1: () => null,
  h2: ({ children }) => {
    const label = getText(children);
    const id = slugifyGuideHeading(label);

    return (
      <h2 id={id} data-guide-section className={styles.sectionHeading}>
        {children}
      </h2>
    );
  },
  h3: ({ children }) => <h3 id={slugifyGuideHeading(getText(children))}>{children}</h3>,
  a: ({ href = "", children }) => {
    const isInternal = href.startsWith("/") || href.startsWith("#");

    return isInternal ? (
      <Link href={href}>{children}</Link>
    ) : (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  },
  table: ({ children }) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable table region must be keyboard-focusable
    <div className={styles.tableFrame} role="region" tabIndex={0} aria-label="가이드 비교표">
      <table>{children}</table>
    </div>
  ),
  blockquote: ({ children }) => (
    <blockquote>
      <span className={styles.quoteMark} aria-hidden="true">
        “
      </span>
      <div>{children}</div>
    </blockquote>
  ),
};

export function GuideArticle({ markdown }: GuideArticleProps) {
  return (
    <article className={styles.article}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {markdown}
      </ReactMarkdown>
    </article>
  );
}
