import { useState } from 'react'

/**
 * For a dialog that is opened from state, without a DialogTrigger: pass the
 * result to onCloseAutoFocus, so keyboard users return to the button they used.
 * Call it in a component that mounts when the dialog opens.
 */
export const useReturnFocus = () => {
  const [opener] = useState(() => document.activeElement)
  return () => {
    if (opener instanceof HTMLElement) opener.focus()
  }
}
