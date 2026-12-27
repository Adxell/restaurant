import { createFileRoute } from '@tanstack/react-router'
import { AdminPromotions, type PromotionsTab } from '@/features/promotions/admin-promotions'

const PromotionsPage = () => {
  const { tab = 'promotions' } = Route.useSearch()
  return <AdminPromotions tab={tab} />
}

export const Route = createFileRoute('/admin/promotions')({
  validateSearch: (search): { tab?: PromotionsTab } => ({ tab: search.tab === 'groups' ? 'groups' : undefined }),
  component: PromotionsPage,
})
