import { Fragment, type ReactNode } from 'react'
import {
  parseMarkdownBlocks,
  sanitizeMarkdownUrl,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from '../domain/markdown'

interface MarkdownRendererProps {
  content: string
}

function renderInlines(
  nodes: MarkdownInlineNode[],
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`
    switch (node.type) {
      case 'text':
        return <Fragment key={key}>{node.text}</Fragment>
      case 'break':
        return <br key={key} />
      case 'code':
        return <code key={key}>{node.text}</code>
      case 'strong':
        return <strong key={key}>{renderInlines(node.children, key)}</strong>
      case 'em':
        return <em key={key}>{renderInlines(node.children, key)}</em>
      case 'del':
        return <del key={key}>{renderInlines(node.children, key)}</del>
      case 'link': {
        const safeHref = sanitizeMarkdownUrl(node.href)
        const children = renderInlines(node.children, key)
        if (!safeHref) {
          return <span key={key}>{children}</span>
        }
        const isExternal = /^https?:\/\//i.test(safeHref)
        return (
          <a
            key={key}
            href={safeHref}
            onClick={(e) => e.stopPropagation()}
            {...(isExternal
              ? { target: '_blank', rel: 'noopener noreferrer' }
              : {})}
          >
            {children}
          </a>
        )
      }
    }
  })
}

function renderBlocks(
  blocks: MarkdownBlockNode[],
  keyPrefix: string,
): ReactNode[] {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`
    switch (block.type) {
      case 'paragraph':
        return <p key={key}>{renderInlines(block.inlines, key)}</p>
      case 'code_block':
        return (
          <pre key={key}>
            <code>{block.code}</code>
          </pre>
        )
      case 'blockquote':
        return (
          <blockquote key={key}>{renderBlocks(block.blocks, key)}</blockquote>
        )
      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul'
        return (
          <ListTag key={key}>
            {block.items.map((item, itemIndex) => (
              <li key={`${key}-li-${itemIndex}`}>
                {renderInlines(item, `${key}-li-${itemIndex}`)}
              </li>
            ))}
          </ListTag>
        )
      }
    }
  })
}

/**
 * XSS 対策（生 HTML 無効化・URL スキーム制限・外部リンク属性付与）を統一適用する軽量 Markdown 描画コンポーネント。
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const blocks = parseMarkdownBlocks(content)
  return <>{renderBlocks(blocks, 'md')}</>
}
