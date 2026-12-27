import { useEffect } from 'react'

const siteName = 'Restaurant'

export const usePageTitle = (title: string) => {
  useEffect(() => {
    document.title = `${title} · ${siteName}`
    return () => {
      document.title = siteName
    }
  }, [title])
}
