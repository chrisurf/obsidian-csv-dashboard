<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Form layout**

<!-- /guide:header -->

# Form layout

The form is a grid of 12 columns, divided into sections — for a brand, say _Contact_, _Partnership_ and _Notes_. You decide where each field goes and how wide it is. The card view uses the same sections and order, so arranging the form also arranges the card.

## Edit the layout

Open a database in the form view and select **Edit form layout** (the grid icon in the toolbar). You can also run the command _Edit form layout_, or pick it from the tab's **⋯** menu; both switch to the form first. The form switches to editing mode:

![The Bloom Oat Drinks form in editing mode, with a handle, a width button and a hide button on every field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/layout-editor.png)

Every field becomes a small panel with its type icon and three controls:

- **Handle** (the dots on the left) — drag the field to a new place, inside its section or into another one. This works with a mouse and with touch; on a touch screen, press the handle briefly before you drag.
- **Width** — choose ¼, ⅓, ½, ⅔, ¾ or full width. Put _Email_ and _Phone_ side by side at ½ each, and give _Notes_ the full width.
- **Hide** (the crossed-out eye) — move the field into the **Hidden in form** tray at the end.

When you're finished, select **Done** in the bar at the bottom, or the grid icon again. Every change is saved into the database's configuration right away.

## Sections

- **Add section** at the end adds an empty section called _New section_. Drag fields into it; an empty section says _Drop fields here_.
- **Rename** a section by typing into its title.
- **Reorder** sections by dragging their handle.
- **Remove** a section with its trash icon. Its fields move into the section before it (or the next one, for the first section) — nothing is lost. The last remaining section can't be removed.

The form shows section titles only when there is more than one section. A section without visible fields is left out of the form and the card.

## Show a section only when it applies

Some fields only matter for some records. Keep them in the same database, in a section that appears only when it applies — instead of a second file with the same records. In a book list, a _Loan_ section with _Lent to_ and _Due back_ is only needed when _Status_ is _Lent out_; for collaborations, a _Contract_ section only when _Status_ is _Booked_ or _Done_.

1. In editing mode, select the eye icon in the section's title row (**Show only when…**).
2. Pick a field, how to compare it, and a value. Choice fields offer their choices; for **is any of**, tap every value that should show the section.
3. Select **Save**. The section now carries a label such as _Only when Status is Lent out_; select it to change the condition.

You can compare with:

| Comparison                          | Shows the section when the field …                       |
| ----------------------------------- | -------------------------------------------------------- |
| **is** / **is not**                 | has (or doesn't have) the value                          |
| **is any of**                       | has one of several values                                |
| **contains** / **does not contain** | includes the text, or — for multiple choices — the value |
| **is empty** / **is not empty**     | has no value (or has one)                                |
| **is checked** / **is not checked** | is a yes / no field that's set to yes (or not)           |

Comparisons ignore upper and lower case and accents, and compare numbers as numbers. **Add condition** tests more fields; with more than one condition, choose whether **all** of them or **any** of them must hold. To show the section always again, open the condition and select **Always show**.

What a hidden section does:

- The **form** leaves it out and brings it back as you change the field it depends on — while you type or as soon as you pick a choice.
- The **card** leaves it out too. The **table** always shows every column.
- Fields in a hidden section don't block saving, even when they're required. Their values are kept: hide the section and show it again, and everything is still there.

If you rename the field a condition tests, the condition follows the new name. If you delete that field, the condition is removed and the section is always shown.

## Hidden fields

Hidden fields wait in the **Hidden in form (n)** tray. Drag one back into a section, or select **Show** on it. To hide a field, you can also drag it into the tray.

Hiding a field in the form doesn't delete it or its values; it's still in the file, in the table and on the card. To hide a field from the table or the card too, use the visibility switches in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#visibility).

## How the card follows

The card shows the same sections in the same order, with the same widths. A few fields have a fixed place on the card instead: the title, the subtitle and the image go into the header, choices become chips under the title, and images, audio and video always take the full width. See [Card view](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/card.md).

## On narrow panes and phones

The layout follows the width of the pane, not of the screen:

- In a narrow pane (a sidebar, a split view), small fields pair up and wide fields take the whole row.
- On a phone, every field gets its own row.

You set the layout once; CSV Dashboard adapts it. See [On iPhone, iPad and Android](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/mobile.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form.md"><b>Form view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md"><b>Search and navigation</b></a></td>
</tr></table>

<!-- /guide:footer -->
