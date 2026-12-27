import { Drawing } from './drawing'

const Rings = () => (
  <svg viewBox="0 0 400 400" className="absolute top-0 left-0 w-72 fill-none stroke-border sm:w-[26rem]">
    <circle cx="80" cy="60" r="180" />
    <circle cx="60" cy="50" r="235" />
    <circle cx="20" cy="20" r="330" />
  </svg>
)

export const Background = ({ isHome }: { isHome: boolean }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <Rings />
    {!isHome && (
      <>
        <Drawing name="basil" className="top-24 -right-16 w-56 rotate-12 max-xl:hidden 2xl:right-6 2xl:w-64" />
        <Drawing name="rosemary" className="top-96 -left-14 w-44 max-xl:hidden 2xl:left-10 2xl:w-52" />
        <Drawing name="garlic" className="right-2 bottom-16 w-44 -rotate-12 max-xl:hidden 2xl:right-16 2xl:w-52" />
      </>
    )}
  </div>
)
