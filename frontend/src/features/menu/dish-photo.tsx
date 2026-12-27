import { UtensilsIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export const DishPhoto = ({ image, className }: { image: string; className?: string }) => {
  const [failed, setFailed] = useState(false)
  return (
    <div className={cn('flex aspect-[4/3] items-center justify-center bg-muted text-muted-foreground', className)}>
      {image && !failed ? (
        // The dish's name is next to it, so the photo needs no text of its own.
        <img
          src={`/api/v1/images/${encodeURIComponent(image)}`}
          alt=""
          loading="lazy"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <UtensilsIcon aria-hidden />
      )}
    </div>
  )
}
