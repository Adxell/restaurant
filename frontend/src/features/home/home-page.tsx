import { useQuery } from '@tanstack/react-query'
import { QueryError } from '@/components/query-error'
import { menuQuery } from '@/features/menu/api'
import { Hero } from './hero'
import { Ingredients } from './ingredients'
import { Offers, SpecialDishes } from './special-dishes'
import { Steps } from './steps'
import { section } from './styles'
import { Welcome } from './welcome'

export const HomePage = () => {
  const menu = useQuery(menuQuery)
  const { items = [], combos = [] } = menu.data ?? {}
  return (
    <>
      <Hero />
      <div className="overflow-hidden bg-section pt-px">
        {menu.isError && !menu.data && (
          <div className={`${section} py-16`}>
            <QueryError message="The dishes couldn't be loaded." onRetry={() => menu.refetch()} />
          </div>
        )}
        <SpecialDishes items={items} />
        <Offers items={items} combos={combos} />
        <Welcome />
      </div>
      <Ingredients items={items} />
      <Steps />
    </>
  )
}
