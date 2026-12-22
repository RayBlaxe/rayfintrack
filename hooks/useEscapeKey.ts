'use client'

import { useEffect, useRef } from 'react'

// Open layers, oldest first. Only the topmost one reacts to Escape, so closing
// a confirmation never closes the dialog underneath it as well.
const layers: Array<() => void> = []

function handleKeyDown(e: KeyboardEvent) {
  // Radix dialogs call preventDefault() when they handle Escape themselves.
  if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
  const top = layers[layers.length - 1]
  if (!top) return
  e.preventDefault()
  top()
}

/** Close a hand-rolled dialog with Escape. Radix `Dialog`/`Sheet` don't need it. */
export function useEscapeKey(active: boolean, onEscape: () => void) {
  const callbackRef = useRef(onEscape)

  useEffect(() => {
    callbackRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    if (!active) return
    const layer = () => callbackRef.current()
    if (layers.length === 0) window.addEventListener('keydown', handleKeyDown)
    layers.push(layer)
    return () => {
      layers.splice(layers.indexOf(layer), 1)
      if (layers.length === 0) window.removeEventListener('keydown', handleKeyDown)
    }
  }, [active])
}
