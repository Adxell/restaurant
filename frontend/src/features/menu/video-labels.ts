export type VideoLabel = {
  text: string
  /** The point on the ingredient, in percent of the video's last frame. */
  x: number
  y: number
  side: 'left' | 'right' | 'bottom'
}

export const videoLabels: Record<string, VideoLabel[]> = {
  'classic-burger.mp4': [
    { text: 'Brioche bun', x: 37, y: 15, side: 'left' },
    { text: 'Pickles', x: 63, y: 30, side: 'right' },
    { text: 'Tomato', x: 37.5, y: 40, side: 'left' },
    { text: 'Cheese', x: 62.5, y: 45.5, side: 'right' },
    { text: 'Beef patty', x: 36, y: 55.5, side: 'left' },
    { text: 'Lettuce', x: 66.5, y: 67, side: 'right' },
    { text: 'House sauce', x: 43, y: 82, side: 'left' },
  ],
  'ham-and-cheese-sandwich.mp4': [
    { text: 'Sourdough', x: 69, y: 15, side: 'right' },
    { text: 'Mustard', x: 38, y: 30, side: 'left' },
    { text: 'Smoked ham', x: 68, y: 46, side: 'right' },
    { text: 'Cheddar', x: 36, y: 57.5, side: 'left' },
  ],
  'margherita-pizza.mp4': [
    { text: 'Basil', x: 27, y: 20, side: 'left' },
    { text: 'Mozzarella', x: 73, y: 43.5, side: 'right' },
    { text: 'Tomato sauce', x: 28, y: 59.5, side: 'left' },
    { text: 'Crust', x: 77, y: 74.5, side: 'right' },
  ],
  'caesar-salad.mp4': [
    { text: 'Parmesan', x: 35.5, y: 25, side: 'left' },
    { text: 'Croutons', x: 65.5, y: 40, side: 'right' },
    { text: 'Caesar dressing', x: 34.5, y: 56, side: 'left' },
    { text: 'Romaine', x: 66, y: 64, side: 'right' },
  ],
  'grilled-salmon.mp4': [
    { text: 'Lemon', x: 55, y: 17, side: 'right' },
    { text: 'Lemon butter', x: 37, y: 32, side: 'left' },
    { text: 'Grilled salmon', x: 60.5, y: 50, side: 'right' },
    { text: 'Vegetables', x: 35, y: 66, side: 'left' },
    { text: 'Rice', x: 63, y: 76.5, side: 'right' },
  ],
  'tomato-soup.mp4': [
    { text: 'Basil', x: 61, y: 20, side: 'right' },
    { text: 'Olive oil', x: 42.5, y: 31.5, side: 'left' },
    { text: 'Garlic bread', x: 32.5, y: 58, side: 'left' },
    { text: 'Roasted tomatoes', x: 49.8, y: 55, side: 'bottom' },
  ],
  'french-fries.mp4': [
    { text: 'Sea salt', x: 40, y: 19.5, side: 'left' },
    { text: 'Potato', x: 56, y: 70, side: 'right' },
  ],
  'apple-pie.mp4': [
    { text: 'Vanilla ice cream', x: 56, y: 14, side: 'right' },
    { text: 'Flaky crust', x: 35.5, y: 38, side: 'left' },
    { text: 'Cinnamon apples', x: 62.5, y: 54, side: 'right' },
  ],
  'soda.mp4': [
    { text: 'Cola', x: 26.6, y: 48, side: 'bottom' },
    { text: 'Orange', x: 50, y: 47, side: 'bottom' },
    { text: 'Lemon-lime', x: 73.4, y: 52, side: 'bottom' },
  ],
  'fresh-lemonade.mp4': [
    { text: 'Mint', x: 45, y: 11.5, side: 'left' },
    { text: 'Fresh lemon', x: 54.5, y: 27.4, side: 'right' },
    { text: 'Ice', x: 37.5, y: 25.5, side: 'left' },
    { text: 'Lemonade', x: 62, y: 57, side: 'right' },
  ],
}
