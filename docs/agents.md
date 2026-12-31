# Agents

Your agents can change your theme, single colors, light or dark mode, file and interface icons, and the icons of your
sessions and projects when you ask them to in a chat.

## What happens

1. You say what you want. The agent looks up the colors there are, searches vscodethemes.com, or makes a theme of its own, and puts a card in the chat that says what will change.
2. You press **Apply** or **Use**, or **Not now**. It shows at once, on every page you have open.
3. **Put back** on the card undoes it. You can also ask for that, even some changes later: "Put it back how it was before the
   notebook."

Before anything is replaced it is kept: a new theme never replaces one of yours, and themes installed stay in your list. The last 20 states before an agent's change are kept to go back to.

If a change would leave text hard to read, the card says so.

## Whose theme changes

- Only yours, and only by your press. Themes are yours alone in Pi Roam: no agent can read or change them by itself. Your own
  page makes the change when you press.
- In a session with several people, the card is for the person who wrote last. The others see it, but can't press it.
- A message from another session's agent, a plugin or a schedule can't lead to a card, and subagents can't make one.
- The agent sees your themes only after you press the card's button: a change's answer says what you have then.

## What agents can't do

- Give a session or project a picture: they pick from the 248 built-in icons, in the eight colors. A picture of your own
  that one replaces comes back with **Put back**.
- See your screen. Paste a screenshot, and they can look at that.
- Use a theme from anywhere but the places you can [install one from](installing-themes.md), or color what no
  [color](colors.md) is for. Fonts, sizes and shapes need the [Styles](https://github.com/w3cj/pi-roam-styles) plugin,
  whose tools work with these.

## Turn it off

A place's settings, or Pi's for all, have **Agent tools → Themes**, with a switch for each tool.

## What it costs

One line of about 45 tokens in each session's prompt. All else is read only when you ask for it.
