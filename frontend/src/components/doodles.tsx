import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = { className?: string }

const Doodle = ({ className, viewBox = '0 0 100 100', children }: Props & { viewBox?: string; children: ReactNode }) => (
  <svg
    viewBox={viewBox}
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('absolute', className)}
  >
    {children}
  </svg>
)

const fill = { className: 'fill-primary', stroke: 'none' }

export const Burger = ({ className }: Props) => (
  <Doodle className={className}>
    <path {...fill} d="M20 46C20 24 40 14 58 14s36 14 36 32Z" />
    <path {...fill} d="M20 72h74c0 12-8 16-16 16H36c-10 0-16-6-16-16Z" />
    <path d="M12 42C12 20 32 9 50 9s38 13 38 33Z" />
    <path d="M34 23l4 3M50 18l4 2M64 26l4-2M48 31l4 2M74 34l3 2M26 35l3-2" />
    <path d="M9 50c5 8 10 8 14 0 5 8 10 8 14 0 5 8 10 8 14 0 5 8 10 8 14 0 5 8 10 8 14 0 4 7 9 7 12 0" />
    <path d="M14 61h72M13 68h74c0 12-8 17-16 17H29c-10 0-16-6-16-17Z" />
  </Doodle>
)

export const PizzaSlice = ({ className }: Props) => (
  <Doodle className={className}>
    <path {...fill} d="M8 24C32 8 70 6 94 20l-5 12C66 20 38 22 15 35Z" />
    <path d="M6 22C32 5 70 4 95 18c3 5 0 11-5 13L54 94 13 35C7 33 4 27 6 22Z" />
    <path d="M13 35C36 21 66 19 90 31" />
    <circle cx="40" cy="42" r="7" />
    <circle cx="65" cy="40" r="6" />
    <circle cx="54" cy="64" r="6" />
    <path d="M50 50l3 2M30 47l2 3M62 54l3-2" />
  </Doodle>
)

export const Fries = ({ className }: Props) => (
  <Doodle className={className}>
    <path {...fill} d="M27 50c14 9 40 9 54 0l-8 45H35Z" />
    <path d="M27 46l-7-28 8-2 6 32M36 48l-2-38h9v40M47 50l2-42 9 1-3 41M59 50l7-37 8 2-6 33M70 47l10-24 7 4-10 20" />
    <path d="M20 45c16 11 44 11 60 0l-8 46H28Z" />
  </Doodle>
)

export const Drumstick = ({ className }: Props) => (
  <Doodle className={className}>
    <path {...fill} d="M64 66l14 13c5-4 13-1 12 6 0 4-3 5-6 5 1 4-2 8-6 8-6 0-9-7-5-12L59 72Z" />
    <path d="M57 73C36 76 8 62 6 36 4 12 28 0 48 12 70 25 76 48 67 64" />
    <path d="M59 71l7-7 11 11c5-4 13-1 12 6 0 4-3 5-6 5 1 4-2 8-6 8-6 0-9-7-5-12Z" />
    <path d="M17 38c-1-9 5-16 14-16M40 32l3 2M32 48l3 1M52 50l2-3" />
  </Doodle>
)

export const Cup = ({ className }: Props) => (
  <Doodle className={className}>
    <path {...fill} d="M31 52h50l-5 43H37Z" />
    <path d="M22 30h54l-7 62H29ZM18 30c0-6 4-9 9-9h44c5 0 9 3 9 9ZM50 21l6-16 12-2M25 48h48" />
    <circle cx="42" cy="64" r="3" />
    <circle cx="56" cy="74" r="2.5" />
  </Doodle>
)

export const Leaf = ({ className }: Props) => (
  <Doodle className={cn('text-primary', className)} viewBox="0 0 100 70">
    <path d="M6 58C12 22 50 4 94 12 84 48 46 70 6 58ZM6 58C34 48 58 34 80 21M38 46l-2-16M52 38l16 5" />
  </Doodle>
)

export const Squiggle = ({ className }: Props) => (
  <Doodle className={className} viewBox="0 0 100 30">
    <path strokeWidth={3} d="M4 14C20 2 34 26 52 14S80 6 96 24" />
  </Doodle>
)
