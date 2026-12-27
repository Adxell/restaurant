# Checks

[probe] means the script can find it. The rest needs reading and looking.

## Always serious

- A failed load that looks empty, or an error with no way to try again [probe]
- A success message before the API answered, or a button that does nothing
- A price, status or time that is wrong, old or missing its unit
- Something the mouse can do and the keyboard can't
- No visible sign of where the keyboard is, including on the selected item [probe]
- A button or field without a name for screen readers [probe]
- Content or buttons cut off at 320 wide, or at 200% zoom [probe]
- Something shown only by color
- Something that can't be undone and doesn't ask first
- Typed text lost after an error

## The task

- Can it be finished without going back or guessing?
- Is the next step visible without searching, and reachable with a thumb?
- Does each button say what will happen, like "Place order"?
- Does pressing twice, or on a slow connection, create two orders?
- After an action, does the page show the result where the person is looking?
- Does the back button go back, with the filter still chosen?
- If two people change the same order, does the second see what happened?

## States

- **Loading:** says what is loading, and the page doesn't jump when it arrives
- **Empty:** says why, and offers the next step if there is one
- **Failed:** what failed, in plain words, and what to do
- **Not found and not allowed:** says so and gives a way out
- **Working:** the button says so and can't be pressed again
- **Awkward data:** long names, no photo, a broken photo, a discount, a high price, many items

## Forms

- Labels stay visible while typing
- Errors sit next to their field, say how to fix it, and are read aloud
- The first wrong field gets the focus
- `type`, `autocomplete` and `inputmode` match, so phones show the right keyboard
- Enter sends the form

## Reading and touching

- Text reaches 4.5:1 contrast, large text 3:1 [probe]
- Text over photos and videos: check by eye
- Touch targets are at least 24px, and 44px for the main action [probe finds under 24px]
- One `h1` per page, headings in order [probe checks the h1]
- Photos that say something have `alt`; decorative ones have `alt=""` [probe finds missing]

## Keyboard and screen readers

- Tab order follows the page
- Dialogs keep the focus inside, close with Escape and return it to the button that opened them
- Changes that happen by themselves, like a new order status, are read aloud with `role="status"`
- Reduced motion is respected

## Honest words

- No invented numbers, reviews or claims
- "Recent", "live" and "updated" are true
- Messages say what happened, not "Oops"
- No explaining the page, like "Click the button below"

## Speed

The code only gives hints, so report them as "possible":

- Photos much larger than shown, or without a fixed shape
- Everything loaded at once, videos included
- Long lists without "Load more"
