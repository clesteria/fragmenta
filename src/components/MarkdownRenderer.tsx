import { MessageSquareQuote } from '@lucide/solid'
import type { JSX } from '@solidjs/web'
import { createMemo, For } from 'solid-js'
import {
  parseMarkdownBlocks,
  sanitizeCitationUrl,
  sanitizeMarkdownUrl,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from '../domain/markdown'
import { openExternalUrl } from '../storage/externalLink'
import { isTauriRuntime } from '../storage/runtime'

function handleExternalLinkClick(e: MouseEvent, href: string): void {
  e.stopPropagation()
  if (isTauriRuntime()) {
    e.preventDefault()
    void openExternalUrl(href)
  }
}

interface MarkdownRendererProps {
  content: string
  disableLinkTabFocus?: boolean
}

function renderCiteLink(
  safeHref: string,
  disableLinkTabFocus: () => boolean,
): JSX.Element {
  return (
    <a
      class="markdown-cite-link"
      href={safeHref}
      tabindex={disableLinkTabFocus() ? -1 : undefined}
      onClick={(e) => handleExternalLinkClick(e, safeHref)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open citation source"
    >
      <MessageSquareQuote size={13} aria-hidden="true" />
    </a>
  )
}

function renderInlines(
  nodes: MarkdownInlineNode[],
  disableLinkTabFocus: () => boolean,
): JSX.Element {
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
            return (
              <strong>
                {renderInlines(node.children, disableLinkTabFocus)}
              </strong>
            )
          case 'em':
            return <em>{renderInlines(node.children, disableLinkTabFocus)}</em>
          case 'del':
            return (
              <del>{renderInlines(node.children, disableLinkTabFocus)}</del>
            )
          case 'link': {
            const safeHref = sanitizeMarkdownUrl(node.href)
            if (!safeHref) {
              return (
                <span>{renderInlines(node.children, disableLinkTabFocus)}</span>
              )
            }
            const isExternal = /^https?:\/\//i.test(safeHref)
            return (
              <a
                href={safeHref}
                tabindex={disableLinkTabFocus() ? -1 : undefined}
                onClick={(e) =>
                  isExternal
                    ? handleExternalLinkClick(e, safeHref)
                    : e.stopPropagation()
                }
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {renderInlines(node.children, disableLinkTabFocus)}
              </a>
            )
          }
          case 'q': {
            const safeCite = node.cite ? sanitizeCitationUrl(node.cite) : ''
            return (
              <q cite={safeCite || undefined}>
                {renderInlines(node.children, disableLinkTabFocus)}
                {safeCite
                  ? renderCiteLink(safeCite, disableLinkTabFocus)
                  : null}
              </q>
            )
          }
        }
      }}
    </For>
  )
}

function renderBlocks(
  blocks: MarkdownBlockNode[],
  disableLinkTabFocus: () => boolean,
): JSX.Element {
  return (
    <For each={blocks}>
      {(block) => {
        switch (block.type) {
          case 'paragraph':
            return <p>{renderInlines(block.inlines, disableLinkTabFocus)}</p>
          case 'code_block':
            return (
              <pre>
                <code>{block.code}</code>
              </pre>
            )
          case 'blockquote': {
            const safeCite = block.cite ? sanitizeCitationUrl(block.cite) : ''
            const quoteEl = (
              <blockquote cite={safeCite || undefined}>
                {renderBlocks(block.blocks, disableLinkTabFocus)}
              </blockquote>
            )
            if (!safeCite && !block.caption) {
              return quoteEl
            }
            return (
              <figure>
                {quoteEl}
                <figcaption>
                  {block.caption ? <span>{`— ${block.caption}`}</span> : null}
                  {safeCite
                    ? renderCiteLink(safeCite, disableLinkTabFocus)
                    : null}
                </figcaption>
              </figure>
            )
          }
          case 'list':
            return block.ordered ? (
              <ol>
                <For each={block.items}>
                  {(item) => (
                    <li>{renderInlines(item, disableLinkTabFocus)}</li>
                  )}
                </For>
              </ol>
            ) : (
              <ul>
                <For each={block.items}>
                  {(item) => (
                    <li>{renderInlines(item, disableLinkTabFocus)}</li>
                  )}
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
  const disableLinkTabFocus = () => props.disableLinkTabFocus ?? false
  return <>{renderBlocks(blocks(), disableLinkTabFocus)}</>
}
