import { Burger, Cup, Drumstick, Fries, Leaf, PizzaSlice, Squiggle } from './doodles'

const Shape = ({ className, path }: { className: string; path: string }) => (
  <svg viewBox="0 0 400 400" className={`absolute fill-background-shape ${className}`}>
    <path d={path} />
  </svg>
)

const Dot = ({ className }: { className: string }) => <span className={`absolute size-3 rounded-full ${className}`} />

const HomeDrawings = () => (
  <>
    <PizzaSlice className="top-14 right-[4%] w-28 rotate-12 max-xl:hidden" />
    <Leaf className="top-44 right-[13%] w-10 rotate-12 max-xl:hidden" />
    <Dot className="top-24 right-[13%] bg-primary max-xl:hidden" />
    <Burger className="top-20 right-6 w-16 rotate-12 max-sm:hidden xl:hidden" />
    <Drumstick className="top-[26.5rem] left-[7%] w-28 -rotate-12 max-xl:hidden" />
    <Leaf className="top-[31rem] left-[20%] w-12 -rotate-12 max-xl:hidden" />
    <Dot className="top-[26rem] left-[23%] bg-primary max-xl:hidden" />
    <Squiggle className="top-[34.5rem] left-[4%] w-14 max-xl:hidden" />
    <Fries className="right-[5%] bottom-72 w-24 rotate-12 max-xl:hidden" />
    <Cup className="bottom-20 left-[4%] w-24 -rotate-12 max-xl:hidden" />
    <Leaf className="bottom-96 left-[5%] w-14 max-xl:hidden" />
    <Burger className="right-6 bottom-10 w-20 rotate-12 lg:right-[14%] lg:w-28" />
    <Dot className="right-[9%] bottom-64 border-2 border-foreground max-xl:hidden" />
  </>
)

// On narrower screens there is no room beside the content.
const MarginDrawings = () => (
  <div className="max-xl:hidden">
    <PizzaSlice className="top-20 right-6 w-20 rotate-12 2xl:right-[5%] 2xl:w-28" />
    <Dot className="top-52 right-20 bg-primary" />
    <Leaf className="top-72 right-8 w-12 rotate-12" />
    <Drumstick className="top-72 left-5 w-20 -rotate-12 2xl:left-[5%] 2xl:w-28" />
    <Dot className="top-60 left-20 bg-primary" />
    <Leaf className="top-[28rem] left-8 w-12 -rotate-12" />
    <Fries className="right-6 bottom-40 w-20 rotate-12 2xl:right-[5%] 2xl:w-24" />
    <Cup className="bottom-10 left-6 w-20 -rotate-12 2xl:left-[5%] 2xl:w-24" />
  </div>
)

export const Background = ({ isHome }: { isHome: boolean }) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    <Shape
      className="-top-36 -left-28 w-96 lg:-top-48 lg:-left-32 lg:w-[38rem]"
      path="M0 0h368c26 44 14 82-22 100-42 20-30 62-52 104-24 46-84 44-108 6-20-32-58-34-88-10-34 26-72 30-98 14Z"
    />
    <Shape
      className="-top-10 -right-32 w-80 lg:-right-40 lg:w-[36rem]"
      path="M112 0h288v372c-52 22-108 8-126-38-16-40 8-72-14-110-20-36-74-38-96-76-24-42-46-100-52-148Z"
    />
    <Shape
      className="top-[34rem] -left-24 w-72 max-lg:hidden"
      path="M60 96c50-58 118-20 152 18 32 36 96 22 122 72 30 58-8 128-74 142-54 12-82-22-132-14C62 324 8 286 8 224c0-52 20-90 52-128Z"
    />
    <Shape
      className="-right-28 bottom-0 w-80 lg:w-[34rem]"
      path="M400 400H40c-26-54 4-104 58-112 46-6 54-48 78-88 28-46 86-50 118-18 30 30 68 22 106-22Z"
    />
    <Shape
      className="-bottom-24 -left-28 w-72 lg:w-[26rem]"
      path="M0 400V150c40-34 96-28 116 14 16 34 58 30 92 58 40 34 42 90 12 178Z"
    />

    {isHome ? <HomeDrawings /> : <MarginDrawings />}
  </div>
)
