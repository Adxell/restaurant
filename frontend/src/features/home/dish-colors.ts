type DishColor = { background: string; text: string }

const light = '#ffffff'
const dark = '#1d1408'

export const defaultColor: DishColor = { background: '#c8321c', text: light }

export const dishColors: Record<string, DishColor> = {
  'margherita-pizza.mp4': defaultColor,
  'classic-burger.mp4': { background: '#f2b233', text: dark },
  'caesar-salad.mp4': { background: '#2f5d2a', text: light },
  'ham-and-cheese-sandwich.mp4': { background: '#eba5a3', text: dark },
  'grilled-salmon.mp4': { background: '#f08a66', text: dark },
  'tomato-soup.mp4': { background: '#ea6a2f', text: dark },
  'french-fries.mp4': { background: '#f7cf4a', text: dark },
  'apple-pie.mp4': { background: '#96501f', text: light },
  'soda.mp4': { background: '#5a1f14', text: light },
  'fresh-lemonade.mp4': { background: '#f1e36a', text: dark },
}
