import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { sanitizeMarkdownUrl } from '../domain/markdown'

interface MarkdownRendererProps {
  content: string
}

/**
 * XSS 対策（生 HTML 無効化・URL スキーム制限・外部リンク属性付与）を統一適用する Markdown 描画コンポーネント。
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      urlTransform={sanitizeMarkdownUrl}
      components={{
        a: ({ href, children, ...props }) => {
          const safeHref = href ? sanitizeMarkdownUrl(href) : ''
          if (!safeHref) {
            return <span>{children}</span>
          }
          const isExternal = /^https?:\/\//i.test(safeHref)
          return (
            <a
              {...props}
              href={safeHref}
              onClick={(e) => e.stopPropagation()}
              {...(isExternal
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
            >
              {children}
            </a>
          )
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}
