import { CalendarIcon } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Props = {
  id: string
  label: string
  value: Date | undefined
  error?: string
  startMonth: Date
  endMonth: Date
  defaultMonth: Date
  disabled?: ComponentProps<typeof Calendar>['disabled']
  onValueChange: (value: Date) => void
}

export const DateField = ({
  id,
  label,
  value,
  error,
  startMonth,
  endMonth,
  defaultMonth,
  disabled,
  onValueChange,
}: Props) => {
  const [open, setOpen] = useState(false)
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className="justify-between border-input font-sans tracking-normal"
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-value ${id}-error` : `${id}-value`}
          >
            <span id={`${id}-value`} className={value ? undefined : 'text-muted-foreground'}>
              {value ? value.toLocaleDateString('en-US', { dateStyle: 'long' }) : 'Select a date'}
            </span>
            <CalendarIcon className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            captionLayout="dropdown"
            selected={value}
            startMonth={startMonth}
            endMonth={endMonth}
            defaultMonth={value ?? defaultMonth}
            disabled={disabled}
            onSelect={(date) => {
              if (date) onValueChange(date)
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  )
}
