# Signs

Each line is a sign and its fix. Check `design.md` for the choices that must stay.

## Color and surfaces

- Hex or default Tailwind colors in a component, like `text-gray-500` → a token
- Orange on several things at once → keep it on the main action
- Gradients, glows, colored shadows, glass or blurred blobs → plain surface with a `border` line
- A card inside a card → one surface, separated by space or a line
- Pale gray text → `text-muted-foreground`

## Type

- Dish names in Geist, or paragraphs in David Libre → swap them
- A David Libre weight other than 500 or 700, or italic → the browser fakes it; use a real weight
- Uppercase labels with wide letter spacing → sentence case
- Many sizes on one page → a few steps, with a clear gap between title and text
- Prices that do not line up → `tabular-nums`, aligned right in tables

## Spacing and shape

- One-off values like `mt-[13px]` → the nearest Tailwind step
- Cards in a row with different padding, or buttons at different heights → same padding, action at the bottom
- Everything a pill, or everything the same radius → shapes from `design.md`
- A title as close to the section above as to its own content → more space above

## Words

- Emoji, exclamation marks or "Welcome back" titles → name the page
- Claims that fit any restaurant, like "a culinary journey" → a dish, an ingredient or a step of the order
- Hype: delicious, unforgettable, seamless, elevate → say what is in it or what happens next
- Buttons like "Submit" or "Learn more" → the action: "Place order", "See what's in it"
- "Something went wrong" alone → what happened and what to do
- Unproven numbers, stars or quotes → remove and tell the user

## Layout and components

- Three equal cards with an icon, a title and a vague line → use them only for real steps or facts
- A small badge above a title, or a label that repeats it → remove
- Three or more buttons together → one main, one secondary
- An icon on every label → keep the ones that help find something
- Emoji or mixed icon sets → `lucide-react`, one size per row
- Admin pages with charts or number cards nobody asked for → the table and its actions
- A dead end, like an empty cart with no link → one sentence and the next step

## Pictures

- Stock-looking or unrelated photos → the restaurant's own dishes
- A stretched, badly cropped or cut-off dish → `object-cover`, dish centered
- Drawings that cross small text or compete with a photo → move them to the margin
- Informative photos without `alt`, or decorative ones with it → fix the `alt`

## Motion

- Things that pulse, float or bounce without a reason → still
- Cards that grow on hover → a color or underline change
- `transition-all` in new code → name what changes, like `transition-colors`
- Animating width, height or position → `transform` and `opacity`
- Animation that ignores reduced motion → `motion-safe:`, or the check in `dish-video.tsx`

## Phone

- Desktop columns squeezed small → stack them, or two compact columns
- Targets under 24px, or main actions under 40px → bigger
- Drawings or photos causing sideways scroll → `overflow-x-clip` on the section
- Tables cut off without a way to scroll → scroll inside the table, not the page
