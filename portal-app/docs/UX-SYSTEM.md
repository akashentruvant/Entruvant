# Entruvant portal: buttons and navigation

The rules every screen follows. Code: `src/styles.css` (section "UX system"), `src/ui/bits.tsx` (`PageHead`, `Crumbs`), `src/ui/Sidebar.tsx`, `src/ui/Layout.tsx`.

## Who it is for

| Account | How they use it | What that means |
|---|---|---|
| Team (Ops, Sales, Delivery, Giving) | All day, many pages, often in a hurry | A working tool: dense, every page one click away, keyboard first. |
| Family | A few times a month, unhurried | Calm and spacious. Never a work tool. Few choices on screen. |
| Partner, Charity | Occasionally, a handful of pages | Simple top bar, the same buttons as everyone else. |

## Buttons

One system. Never style a `<button>` or link into a button any other way.

| Variant | Class | Use for |
|---|---|---|
| Primary | `btn` | The one main action of the view (Save, New quote, Send). Gold. **One per view**: a form, a panel or a page header. |
| Secondary | `btn secondary` | Every other action beside it (Cancel, Duplicate, Send to the family when Save is primary, Open in HubSpot). Outlined navy. |
| Quiet | `btn quiet` | Low-weight actions in toolbars and icon buttons (close, sidebar toggle). No border until hover. |
| Danger | `btn danger` | Destroys or withdraws saved work or decides against someone (Delete, Withdraw, Decline). Outlined red. Always confirm first when it cannot be undone. |
| Danger link | `link danger` | The same, inside a table row or list item, where a full button would be too heavy. |
| Link | `link` | Navigation, and light actions inside text or rows (Edit, Mark all read). Underlined. Not for the main action. |
| Icon | add `icon` | Square button with only an icon. Must have `aria-label`. |

Sizes: default (`--btn-h`: 44px for families, partners and charities; 40px for the team on desktop; 46px on phones) and `sm` (34 / 32 / 40px) for toolbars, table rows and dense panels. Do not set sizes inline.

Rules:
- **Form rows** (`btn-row`, `cal-btns`): left aligned, primary first, then secondary, danger last. In a panel footer, right aligned with the primary last (nearest the edge).
- A form's **Cancel** that only closes the form is secondary, not red. Cancel that cancels something saved (a visit, time off) is danger.
- **Filters and views** (Open/All, Board/List, Mine/Everyone) are a segmented control: `<div className="seg" role="group">` with `aria-pressed`. Never a row of primary and secondary buttons.
- **Tabs** that switch panels of one page use `.tabs` with `role="tablist"`. A segmented control is not a tab bar.
- Disabled buttons are 50% opacity and do nothing. Prefer explaining why nearby.

## Page header (`PageHead`)

```
Crumbs (detail pages only):  Families / The Lindqvist family
Eyebrow:                     FAMILIES                         [Secondary] [Primary]
Title (the page's one h1):   Giving
Lead (one or two lines):     What this page is for.
```

- `label`: on team pages, the sidebar group the page sits in (Your day, Families, Network, The firm, Finance). Omit it when it would repeat the title.
- `actions`: the page's actions, top right, on the title's line; primary last. On phones they wrap onto their own line under the title.
- `crumbs`: every detail page inside a list (families/:id, partners/:id, charities/:id, giving/:id, hubspot/:dealId, a quote, a sent form). The last crumb is the current page and is plain text with `aria-current="page"`. Replaces ad-hoc "← Back" links.

## Navigation per account

**Team: sidebar** (desktop 1024px and up).
- Brand, then Search (opens the command menu, Ctrl/⌘K) and New task, then every page in its group, then the bell and the account menu at the foot.
- Groups come from `menuFor()`; nothing lives only behind the account menu any more. The account menu holds profile, Docs, What's new, Roadmap, Suggest a feature, Feature requests, Security and Sign out.
- Current page: sand background, gold bar, `aria-current="page"`; counts where something waits.
- Groups fold by their heading; the sidebar narrows to icons (button beside the logo, or `[`). Both are remembered in the browser. A folded group still shows the page you are on.
- Below 1024px the sidebar becomes a drawer, opened from the top bar's menu button (tablet) or **More** in the phone's bottom bar. Escape, the scrim or choosing a page closes it; Escape returns focus to the opener.

**Family: top bar, unchanged in feel.** Logo, the pages that fit (the rest under More), bell, and their name opening the full navy menu with its groups and "Your advisor" tile. Bottom bar on phones. The bar now lines up with the page column.

**Partner and charity: top bar**, as for families, with fewer pages.

## Spacing and alignment

- Page column 1200px max; header bar, page and footer share the same left edge.
- Team pages: 32px gutters on desktop, 24px on tablet, 16px on phones. Others: 28px and 16px.
- Spacing steps: 4, 8, 10, 12, 16, 24, 32. Button gaps 10px. Header to content 24px.
- In any horizontal row, buttons centre on the row line; in vertical stacks they sit at the start.

## Focus and keyboard

- Every focusable control shows a 2px navy ring (gold on navy surfaces). Never remove an outline without a replacement.
- Escape closes menus, popovers, drawers and dialogs.
- Team shortcuts: ⌘K / Ctrl K search and jump; `g` then a letter jumps between pages; `c` creates on lists; `[` narrows the sidebar. Shortcuts never fire while typing.
- One h1 per page. Navigation landmarks are labelled (Main, Breadcrumb, Team navigation).

## Phones

- Team and family: bottom bar with four places and More. Team More opens the sidebar drawer; family More opens the navy menu.
- Buttons are at least 40px tall; page actions wrap onto their own line under the title.
- Tables become stacked cards; tabs scroll sideways.

## What we borrowed, and what we did not

| Pattern | From | Why it fits |
|---|---|---|
| Grouped, collapsible left sidebar with remembered state | ClickUp, Linear, Notion | The team has 20+ pages; a top bar showed eight and hid Quotes, Finance and Admin behind the account menu. |
| `[` to narrow the sidebar, ⌘K to jump | Linear, Notion | People who live in the tool want the keyboard. |
| Search and "New" at the top of the sidebar; account and notifications at the foot | Linear, Asana | The two things you do from anywhere stay in one place on every page. |
| Title left, actions right, one primary | Stripe Dashboard | The main action is always in the same spot. |
| Breadcrumbs on detail pages | Stripe, Asana | Detail pages had four kinds of "← back" link. |
| Red outlined destructive buttons, confirm first | Stripe, GitHub | Delete and Withdraw looked like Edit. |
| Segmented controls for filters | Linear | Toggle rows of gold and outlined buttons read as two actions, not a choice. |

Deliberately **not** for families: no sidebar, no dense lists, no keyboard shortcuts on show, no counts or badges beyond the bell, no colour-coded status everywhere, no command palette. Families keep the top bar, the generous spacing and the navy menu with "Your advisor"; they only gain consistent buttons and alignment. No gradients, shadows or motion were added for effect anywhere; the drawer slide is the only movement, and it is skipped for people who prefer reduced motion.
