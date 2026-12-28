import { MutationObserver, onlineManager } from '@tanstack/react-query'
import { afterEach, expect, test, vi } from 'vitest'
import { createQueryClient } from './query-client'

afterEach(() => onlineManager.setOnline(true))

test('a change fails without a connection instead of waiting', async () => {
  onlineManager.setOnline(false)
  const mutationFn = vi.fn().mockRejectedValue(new Error('no connection'))
  await expect(new MutationObserver(createQueryClient(), { mutationFn }).mutate(undefined)).rejects.toThrow('no connection')
})
