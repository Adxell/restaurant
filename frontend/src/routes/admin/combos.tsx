import { createFileRoute } from '@tanstack/react-router'
import { AdminCombos } from '@/features/menu/admin-combos'

export const Route = createFileRoute('/admin/combos')({ component: AdminCombos })
