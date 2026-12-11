<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · **[Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md)** · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) › **Undo changes**

<!-- /guide:header -->

# Undo changes

Every change you make to a record can be taken back — a value typed into the form, a status picked by mistake while scrolling on the phone, a ticked box in the table, a deleted record.

## Right after a change

After each saved change, a short notice shows what changed, with **Undo**: _Status changed · Undo_. It stays for a few seconds, at the top of the screen — never over the keyboard.

![After deleting a brand: the notice "Brew & Bean Coffee" deleted with an Undo button](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/undo-notice.png)

## Undo and redo in the toolbar

The toolbar of every database has **Undo** (the arrow bending left) and **Redo** next to the search. They are dimmed while there is nothing to undo or redo; on a phone, **Redo** only appears once you have undone something.

- **Undo** takes back the last change, then the one before, and so on.
- **Redo** repeats what you just undid.
- **Press and hold** (or right-click) either one to see the latest changes, such as _Oat latte pancakes · Status: Posted → Confirmed_. Select one to undo everything down to it.
- On a computer, **Ctrl+Z** (**Cmd+Z** on a Mac) undoes and **Ctrl+Shift+Z** (**Cmd+Shift+Z**) redoes — while no text field is active. Inside a text field, these keys undo your typing as usual.

What can be undone: changed values in the form, the table and the card, new records, duplicates, deleted records, and links made or removed from a card. That's why **Delete** doesn't ask first any more — **Undo** brings the record back at its place.

## Before a field is saved

A text, number or note field is saved when you leave it. While you are still in it:

- **Escape** puts back the value it had before, and nothing is saved.
- The **Undo** button turns into **Reset field** (a round arrow, in the accent color) and does the same — handy on a phone.

## How it works

- **One step per action.** Typing a name and leaving the field is one step, not one per letter.
- **Exactly that change.** Undo turns back the value you changed and nothing else in the file. Afterwards the CSV holds exactly the old value.
- **Checked like any edit.** Undo saves the same way as any change and follows the field's rules.
- **Changed elsewhere?** If a value changed since — on another device, through sync, or in another app — CSV Dashboard asks before it overwrites it: _Changed since_, **Undo anyway** or **Cancel**.
- **For this session.** Each database keeps its last 100 steps while Obsidian is open. When you close Obsidian, the history is gone; your data stays as it is.

## Save when you leave a record

Don't want every tap saved right away? In [Settings → Saving](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving), turn off **Save automatically** and turn on **Save when leaving a record**. The form then keeps your changes while you work on a record — the bar at the bottom says _Unsaved changes — saved when you leave this record_ — and saves them when you step to another record, switch to the card or the table, or close the tab. A record with an invalid value isn't saved; you're asked what to do instead. With both settings off, nothing is saved until you select **Save**, as before.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/search-and-navigation.md"><b>Search and navigation</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/mobile.md"><b>On iPhone, iPad and Android</b></a></td>
</tr></table>

<!-- /guide:footer -->
