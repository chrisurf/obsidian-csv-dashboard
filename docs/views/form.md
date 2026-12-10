<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Form view**

<!-- /guide:header -->

# Form view

The form shows one record with an input for every field. Use it to enter new records and to change existing ones — a new brand that got in touch, or the post date of a collaboration that moved.

![The brand Copper Pan Cookware in the form view, with an input for every field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form.png)

## Inputs made for each type

Every [field type](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) gets a fitting input:

| Type                      | Input                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Text                      | A text box. **Enter** finishes it.                                                                                                                                                   |
| Long text                 | A text box that grows as you write. Markdown works.                                                                                                                                  |
| Email, phone, URL         | A text box with a button next to it that writes the email, calls the number or opens the link.                                                                                       |
| Number, decimal, percent  | A number box. You can type `12.5` or `12,5`; it is stored the way the field says.                                                                                                    |
| Currency                  | A number box with the currency sign in front, such as **€** next to a _Fee_.                                                                                                         |
| Date, date and time, time | A date or time picker, and a **Today** (or **Now**) button. A value the field can't read stays in the file and is shown as _Stored as "…"_ under the picker.                         |
| Yes/no                    | A toggle with _Yes_ or _No_ next to it.                                                                                                                                              |
| Rating                    | Stars. Select a star to set the rating; select the same star again to clear it.                                                                                                      |
| Choice                    | A drop-down with the colored choices. Type to filter it. If the field allows new values, what you type becomes a new choice.                                                         |
| Multiple choice           | Chips with an **Add…** box. Pick from the list, or type a new value and press **Enter** or **,**. Select **×** on a chip, or press **Backspace** in the empty box, to remove one.    |
| Relation                  | The linked records as chips, and a **Link …** button that opens a searchable picker. See below.                                                                                      |
| Image, audio, video, file | A preview above a path box, and a folder button to [choose a file from your vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md#choose-a-file). |
| ID                        | Shown with a lock. IDs are given automatically and can't be changed here.                                                                                                            |

Fields that are [read-only](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#rules) show their value without an input. A required field has a **\*** after its label. If a field has a help text, an info icon sits next to the label and the text is shown under the input.

## Link records

A [relation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) field shows the linked record by its name. In a message, _Brand_ shows _Nonna Rosa Pasta_ and _Collaboration_ shows _One-pan summer pasta_:

![The message "When will the pasta reel go live?": Brand and Collaboration shown as chips, each with a Change button](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-relation.png)

- **Link …** (for example _Link brand_) opens a picker. Type to search the linked database and select a record.
- **Change** replaces the linked record, when the field holds just one.
- Fields that allow several records keep **Link …**, and each pick adds a chip.
- Select a chip's name to open that record as a card; select **×** to unlink it.
- A chip that says _(not found)_ points to an ID that isn't in the linked database any more.

## Checked while you work

Every value is checked when you finish it — when you leave the field, press **Enter** or pick a value. If something is wrong, a short message appears under the field and says what is expected. From then on, the message updates as you type, and disappears as soon as the value is right.

![Copper Pan Cookware with an invalid email address, and the message under the field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-validation.png)

An invalid value is never written to the file. The input keeps what you typed, so you can fix it. Which rules apply is up to you: see [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

## Saving

**With _Save automatically_ on** (the default), every valid change is written to the CSV as soon as you finish the field. There is no save button to forget.

**With _Save automatically_ off**, a bar appears at the bottom as soon as you change something: _Unsaved changes_, with **Discard** and **Save**. **Save** checks the whole record and writes it only when every field is valid. Otherwise you get a note such as _Please fix 2 fields before saving._, the fields that need attention are marked, and the first one gets the focus.

If you leave a record that has unsaved changes — step to another record, switch to the card or the table, or select **+** — CSV Dashboard asks what to do: **Keep editing**, **Discard** or **Save**. With **Save when leaving a record** on, it saves them instead, as long as they are valid.

Every saved change can be undone, and **Escape** resets a field before it's saved. See [Undo changes](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md).

The setting is under [Settings → Saving](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving).

## New records

Select **+** at the top right (or run _Add a new record_). The form opens empty, with the next ID and any default values filled in, and a banner at the top:

![A new, empty message: the New record banner at the top and Save and Discard at the bottom](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-new.png)

A new record is a draft until it is valid. With _Save automatically_ on, it is saved the moment all required fields are filled in correctly — you'll see it get its number in the navigator. Until then, the bar at the bottom says _Not saved yet_, and **Save** and **Discard** let you save it or throw it away. The navigator shows _New · 14 saved_ while you work on a draft.

A new record started from a card's **+** comes with the link already filled in: a new message from the card of _Bloom Oat Drinks_ has _Bloom Oat Drinks_ as its brand.

New records get the next ID automatically (see [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#ids)).

## Add records in a group

A [segment](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md) describes a group, such as _Open deals_. Open it from a dashboard widget with [`segment:`](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/widgets.md#open-a-segment) — its **form** button or its **+** — and the form becomes the **group form**:

- **The group bar** at the top says _Group: Open deals_ and lists what new records get, such as _Status: Requested_. Select **✕** to leave the group: the form is back to all records.
- **Only the group's records.** The navigator and the arrow keys step through the group, such as _3 of 12_.
- **+ adds another record of the group**, filled in again. Enter one after another without setting the same fields each time.
- **Locked fields.** The fields the group sets show a **lock** and _Set by the group_, so a record doesn't leave the group by accident. Select the lock to change the value.
- **Leaving the group.** Change a field so the record no longer fits, and the bar warns: _This record no longer belongs to the group “Open deals”_. It is saved anyway and stays in view until you move on.
- **Sections that apply** show right away: when the group sets a field that turns on a [section](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md), the new record shows it.
- **The tab remembers** the group form, also after a restart.

### What is filled in

New records start with what the view's filter says a record of the group **is**:

| In the filter                                  | What a new record gets                                   |
| ---------------------------------------------- | -------------------------------------------------------- |
| `Status = Requested` (also _is_)               | That value.                                              |
| `is any of` or `contains` on a choice          | The first value. A multiple choice gets the value added. |
| A relation, such as `Brand = Nonna Rosa Pasta` | The linked record (its ID).                              |
| Conditions joined by `or`                      | The first alternative that fills in something.           |

Comparisons (`>`, `<`), periods (_this month_), _is empty_ / _is not empty_, placeholders like `{today}` and [lookups](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) set nothing — fill them in yourself. When a view's filter sets nothing at all, **+** says so and the record starts empty. [Defaults for new records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table-views.md#defaults-for-new-records) of the view add more values and come first. The values are checked like anything you type.

## Move between records

The navigator at the bottom works like in the card view: first, previous, _4 of 10_, next, last. Select the number to type the record you want to go to. The **←** and **→** keys step through the records too, as long as you aren't typing in a field.

## Arrange the form

Select **Edit form layout** (the grid icon, shown in the form) to drag fields into sections and set their width. See [Form layout](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md"><b>Filter records</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md"><b>Form layout</b></a></td>
</tr></table>

<!-- /guide:footer -->
