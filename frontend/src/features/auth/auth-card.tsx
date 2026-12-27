import type { ReactNode } from 'react'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

export const AuthCard = ({ title, footer, children }: { title: string; footer: ReactNode; children: ReactNode }) => {
  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>
          <h1 className="text-3xl">{title}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
      <CardFooter className="gap-1 text-sm">{footer}</CardFooter>
    </Card>
  )
}
