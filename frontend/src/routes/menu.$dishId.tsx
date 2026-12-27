import { createFileRoute } from '@tanstack/react-router'
import { DishDetails } from '@/features/menu/dish-details'

const Dish = () => {
  const { dishId } = Route.useParams()
  return <DishDetails key={dishId} dishId={dishId} />
}

export const Route = createFileRoute('/menu/$dishId')({ component: Dish })
