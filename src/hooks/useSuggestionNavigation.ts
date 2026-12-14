import { createEffect, createSignal, type Accessor } from 'solid-js'
import { resolveSuggestionKeyAction } from '../components/modal/suggestionNavigationUtils'

export interface UseSuggestionNavigationOptions<T> {
  items: Accessor<readonly T[]>
  onSelect: (item: T) => void
  onSubmitInput?: () => void
}

/**
 * 入力補完候補リストの方向キー選択・Enter 確定・Escape クリアを管理するフック。
 */
export function useSuggestionNavigation<T>(
  options: UseSuggestionNavigationOptions<T>,
) {
  const [activeIndex, setActiveIndex] = createSignal(-1)
  const itemRefs: Array<HTMLElement | undefined> = []

  createEffect(() => {
    options.items()
    setActiveIndex(-1)
  })

  const setItemRef = (index: number, el: HTMLElement | undefined) => {
    itemRefs[index] = el
  }

  const resetHighlight = () => {
    setActiveIndex(-1)
  }

  const handleKeyDown = (e: KeyboardEvent) => {
    const items = options.items()
    const action = resolveSuggestionKeyAction({
      key: e.key,
      isComposing: e.isComposing,
      keyCode: e.keyCode,
      activeIndex: activeIndex(),
      totalCount: items.length,
    })

    switch (action.type) {
      case 'ignore':
        return
      case 'move':
        e.preventDefault()
        setActiveIndex(action.nextIndex)
        itemRefs[action.nextIndex]?.scrollIntoView({ block: 'nearest' })
        return
      case 'select': {
        e.preventDefault()
        const target = items[action.index]
        if (target !== undefined) {
          options.onSelect(target)
          setActiveIndex(-1)
        }
        return
      }
      case 'submitInput':
        if (options.onSubmitInput) {
          e.preventDefault()
          options.onSubmitInput()
          setActiveIndex(-1)
        }
        return
      case 'clearHighlight':
        e.preventDefault()
        e.stopPropagation()
        setActiveIndex(-1)
        return
    }
  }

  return {
    activeIndex,
    resetHighlight,
    setItemRef,
    handleKeyDown,
  }
}
