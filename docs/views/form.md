<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Form view**

<!-- /guide:header -->

# Form view

The form shows one record with an input for every field. Use it to enter new records and to change existing ones.

![A customer record in the form view](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form.png)

## Inputs made for each type

Every [field type](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/field-types.md) gets a fitting input: a date picker for dates, a toggle for yes/no, stars for ratings, a colored drop-down for choices, the currency sign next to amounts, and a phone or email keyboard on mobile. Email, phone and URL fields have a button next to them that writes the email, calls the number or opens the link.

Image, audio and video fields show a preview above the path, and a folder button to [choose a file from your vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md#choose-a-file). [Relation](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md) fields show the linked records as chips, with a searchable picker.

## Checked while you type

Every value is checked as you type. If something is wrong, a short message appears under the field and says what is expected:

![An invalid email address, with the message under the field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-validation.png)

An invalid value is never written to the file. The input keeps what you typed, so you can fix it. Which rules apply is up to you: see [Validation and formats](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md).

## Saving

**With _Save automatically_ on** (the default), every valid change is written to the CSV right away. There is no save button to forget.

**With _Save automatically_ off**, a bar appears at the bottom as soon as you change something: _Unsaved changes_, with **Discard** and **Save**. **Save** checks the whole record and writes it only when every field is valid; otherwise the fields that need attention are marked. If you leave the record with unsaved changes, CSV Dashboard asks whether to save, discard or keep editing.

The setting is under [Settings → Saving](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving).

## New records

Select **+** at the top right (or run _Add a new record_). The form opens empty, with default values filled in, and a banner at the top:

![A new support ticket: the banner at the top and the Save bar at the bottom](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/form-new.png)

A new record is a draft until it is valid. With _Save automatically_ on, it is saved the moment all required fields are filled in correctly — you'll see it get its number in the navigator. Until then, **Save** and **Discard** at the bottom let you save it or throw it away. The navigator shows _New · 10 saved_ while you work on a draft.

New records get the next ID automatically (see [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#ids)).

## Move between records

The navigator at the bottom works like in the card view: first, previous, _4 of 10_, next, last. Tap the number to type the record you want to go to. The ← and → keys step through the records too, as long as you aren't typing in a field.

## Arrange the form

Select **Edit form layout** (the grid icon, shown in the form) to drag fields into sections and set their width. See [Form layout](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/table.md"><b>Table view</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/form-layout.md"><b>Form layout</b></a></td>
</tr></table>

<!-- /guide:footer -->
