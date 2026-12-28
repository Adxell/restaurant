import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useCart } from '@/features/cart/cart'
import { usePageTitle } from '@/hooks/use-page-title'

type Props = { title: string; redirect?: string; footer: ReactNode; children: ReactNode }

export const AuthCard = ({ title, redirect, footer, children }: Props) => {
  usePageTitle(title)
  const isOrdering = useCart().length > 0 && redirect === '/cart'
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="text-3xl">{title}</h1>
        </CardTitle>
        {isOrdering && <CardDescription>You need an account to order. Your cart is saved.</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
      <CardFooter className="gap-1 text-sm">{footer}</CardFooter>
    </Card>
  )
}
