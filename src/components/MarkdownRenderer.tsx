import { createMemo, For, type JSX } from 'solid-js'
import {
  parseMarkdownBlocks,
  sanitizeMarkdownUrl,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from '../domain/markdown'

interface MarkdownRendererProps {
  content: string
}

function renderInlines(nodes: MarkdownInlineNode[]): JSX.Element {
  return (
    <For each={nodes}>
      {(node) => {
        switch (node.type) {
          case 'text':
            return <>{node.text}</>
          case 'break':
            return <br />
          case 'code':
            return <code>{node.text}</code>
          case 'strong':
            return <strong>{renderInlines(node.children)}</strong>
          case 'em':
            return <em>{renderInlines(node.children)}</em>
          case 'del':
            return <del>{renderInlines(node.children)}</del>
          case 'link': {
            const safeHref = sanitizeMarkdownUrl(node.href)
            if (!safeHref) {
              return <span>{renderInlines(node.children)}</span>
            }
            const isExternal = /^https?:\/\//i.test(safeHref)
            return (
              <a
                href={safeHref}
                onClick={(e) => e.stopPropagation()}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {renderInlines(node.children)}
              </a>
            )
          }
        }
      }}
    </For>
  )
}

function renderBlocks(blocks: MarkdownBlockNode[]): JSX.Element {
  return (
    <For each={blocks}>
      {(block) => {
        switch (block.type) {
          case 'paragraph':
            return <p>{renderInlines(block.inlines)}</p>
          case 'code_block':
            return (
              <pre>
                <code>{block.code}</code>
              </pre>
            )
          case 'blockquote':
            return <blockquote>{renderBlocks(block.blocks)}</blockquote>
          case 'list':
            return block.ordered ? (
              <ol>
                <For each={block.items}>
                  {(item) => <li>{renderInlines(item)}</li>}
                </For>
              </ol>
            ) : (
              <ul>
                <For each={block.items}>
                  {(item) => <li>{renderInlines(item)}</li>}
                </For>
              </ul>
            )
        }
      }}
    </For>
  )
}

/**
 * XSS 対策（生 HTML 無効化・URL スキーム制限・外部リンク属性付与）を統一適用する軽量 Markdown 描画コンポーネント。
 */
export function MarkdownRenderer(props: MarkdownRendererProps) {
  const blocks = createMemo(() => parseMarkdownBlocks(props.content))
  return <>{renderBlocks(blocks())}</>
}
