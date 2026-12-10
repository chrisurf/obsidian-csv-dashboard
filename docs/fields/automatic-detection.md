<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Automatic detection**

<!-- /guide:header -->

# Automatic detection

When you open a CSV that CSV Dashboard hasn't seen before, it looks at the column names and the values and picks a type for every column. Most files look right straight away.

## An example

Open `Brands.csv` from Mia's Kitchen without any configuration, and CSV Dashboard finds:

| Column           | Values                      | Detected as                       |
| ---------------- | --------------------------- | --------------------------------- |
| _id_             | 1, 2, 3 … all different     | **ID**                            |
| _Brand_          | Bloom Oat Drinks …          | **Text**, and the card's title    |
| _Logo_           | `media/bloom.svg` …         | **Image**, and the card's picture |
| _Contact person_ | Hannah Brooks …             | **Text**, and the card's subtitle |
| _Email_          | hannah@bloom.example.com …  | **Email**                         |
| _Phone_          | +1 555 0110 …               | **Phone**                         |
| _Category_       | Drinks, Coffee, Grocery …   | **Choice**                        |
| _Status_         | Lead, Active partner …      | **Choice**                        |
| _Partner since_  | 2025-03-12 …                | **Date**, format `YYYY-MM-DD`     |
| _Rating_         | 3, 4, 5                     | **Rating**                        |
| _Website_        | https://example.com/bloom … | **URL**                           |
| _Notes_          | Text with a line break      | **Long text**                     |

In `Collaborations.csv`, _Brand_ and _Package_ become **Relations** to `Brands.csv` and `Packages.csv`, _Fee_ becomes **Currency**, _Paid_ **Yes / no**, _Views_ and _Likes_ **Number** — and _Discount code_, with _MIA10_, _NONNA15_ and _GREEN10_, a **Choice**. A code that contains letters is never taken for a number.

## How a column is detected

CSV Dashboard checks these rules in order and takes the first that fits. Empty cells are ignored.

| Detected as               | When                                                                                                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ID**                    | A column named `id`, `key`, `uuid`, `nr`, `no` or `number` whose cells are all filled and all different. It's read-only and hidden from the form and card.                                         |
| **Relation**              | A column named after another CSV in the same folder — _Brand_, _brand_id_ or _Brand IDs_ next to _Brands.csv_ — whose values are all IDs of that file. See below.                                  |
| **Email**                 | A column named _Email_, _Mail_ or _E-Mail_.                                                                                                                                                        |
| **Phone**                 | A name with _Phone_, _Mobile_, _Cell_, _Tel_, _Fax_, _Telefon_ or _Handy_ in it.                                                                                                                   |
| **URL**                   | A name ending in _Website_, _Homepage_, _URL_ or _Link_ — _Post link_, for example.                                                                                                                |
| **Image**                 | A name with _Photo_, _Picture_, _Image_, _Logo_, _Avatar_, _Cover_ or _Thumbnail_ in it — _Cover image_, _Logo_.                                                                                   |
| **Rating**                | A name ending in _Rating_ or _Stars_, with values from 0 to 5.                                                                                                                                     |
| **Long text**             | A value with a line break, or longer than 120 characters.                                                                                                                                          |
| **Yes / no**              | Values that form a pair: _yes/no_, _true/false_, _y/n_, _ja/nein_, _x_ and empty. _1/0_ counts when both appear, or when the name starts with _is_, _has_, _active_ or _done_.                     |
| **Email**                 | Values that are all email addresses.                                                                                                                                                               |
| **Image / Audio / Video** | Values that all end in an image (`.png`, `.jpg`, `.svg` …), audio (`.mp3`, `.m4a` …) or video (`.mp4`, `.mov` …) extension. Mixed kinds become **File**.                                           |
| **File**                  | Values that are all wikilinks: `[[Contract.pdf]]`.                                                                                                                                                 |
| **URL**                   | Values that all start with `http://` or `https://`.                                                                                                                                                |
| **Date & time**           | Values like _2026-11-20 18:00_ or _20.11.2026 18:00_.                                                                                                                                              |
| **Date**                  | Values like _2026-03-06_, _06.03.2026_ or _03/06/2026_. The format in the file is remembered. When both _MM/DD_ and _DD/MM_ fit, _MM/DD_ wins.                                                     |
| **Time**                  | Values like _18:30_.                                                                                                                                                                               |
| **Percent**               | Values like _8.1 %_.                                                                                                                                                                               |
| **Currency**              | Values with a currency sign or code (_€_, _$_, _£_, _¥_, _CHF_, _EUR_, _USD_, _GBP_), or numbers in a column named like _Price_, _Fee_, _Amount_, _Total_, _Cost_, _Budget_, _Revenue_ or _Value_. |
| **Number**                | Whole numbers, like _48200_.                                                                                                                                                                       |
| **Decimal**               | Numbers with a dot or a comma as decimal separator — both work, and the separator is remembered.                                                                                                   |
| **Phone**                 | Values made of digits, spaces and `+ ( ) - / .`, with at least 6 digits, and at least one starting with `+` or `0` — _+1 (555) 0110_, _+1-555-0110_, _030 23125 123_.                              |
| **Multiple choice**       | A name like _Tags_, _Labels_, _Categories_, _Skills_ or _Interests_, or comma-separated values that repeat — _Instagram, TikTok_ in _Platforms_.                                                   |
| **Choice**                | At least 4 values, at most half of them different (and no more than 12), each up to 40 characters — _Status_, _Channel_, _Discount code_.                                                          |
| **Text**                  | Everything else.                                                                                                                                                                                   |

A few things stay text on purpose:

- **Codes** with letters, like _MIA10_ — they are not numbers.
- **Numbers with a leading zero**, like zip codes `02139` — the zero would get lost.

A phone number written only with digits and spaces, like `+1 555 0110`, looks like a number to CSV Dashboard. Name the column _Phone_ (or _Mobile_, _Tel_ …) and it's a phone field whatever the values look like.

Detected choices get a color each, in alphabetical order, and **Allow new values** is on. Many names work in German too: _Preis_, _Betrag_, _Bild_, _Foto_, _Bewertung_, _Telefon_.

## Title, subtitle and image

CSV Dashboard also picks the special fields of the card:

- **Title** — a text column named _Name_, _Full name_, _Title_, _Subject_, _Company_ or _Product_. Otherwise a _First name_ column, otherwise the first text column. _Brand_ in `Brands.csv` and _Package_ in `Packages.csv` are the first text columns; _Title_ and _Subject_ are found by name.
- **Subtitle** — the first text, choice or email column whose name contains _Contact_, _Format_, _Company_, _Email_, _Role_, _Position_, _Status_, _Category_, _City_ or _Organization_. That's _Contact person_ for a brand, _Format_ for a package and _Status_ for a collaboration or a message.
- **Image** — the first image column, like _Logo_ or _Cover image_.

You can change all three in the [Database entry](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry).

## Relations to sibling files

A column becomes a relation when both of these are true:

- Its name, without an ending like _id_, _ids_, _ref_, _key_ or _nr_, is the name of another CSV in the same folder. Singular and plural don't matter: _Brand_, _Brands_, _brand_id_ and _Brand ID_ all point to `Brands.csv`; _Collaboration_ points to `Collaborations.csv`.
- Every value in it is an ID of that file. That file needs an ID field.

If any cell holds several IDs, like `3, 5`, the relation links to several records. Empty cells are fine — a message without a collaboration simply has none. See [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

### Databases in other folders are not detected

Detection only looks at CSV files in the **same folder**. A column that points to a database somewhere else in the vault, such as an _Author_ column in `Reading/Books.csv` that holds IDs of `People/Authors.csv`, stays a plain text or number field. Set it up once by hand: open **Configure fields**, change the field's type to **Relation** and choose the file as **Linked database**. The relation is stored in the file and stays, even when you move or rename either file. See [Databases in other folders](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md#databases-in-other-folders).

## When the file gets new columns

Added a column to a CSV that is already configured — in a spreadsheet, say? CSV Dashboard detects just the new column and adds it at the end. A column that is gone is dropped from the configuration. Everything else stays as you set it.

## When the detection is saved

The detected configuration is used right away, but it isn't written into the file until you save something — a record or the field configuration. Until then, the CSV stays exactly as it was. With the setting **Store the configuration in the CSV** off, it's never written.

Two ways to write it sooner:

- The command _Store the detected schema in all CSV files_ writes it into every CSV that has no configuration yet.
- The setting **Configure all CSV files automatically** does the same on every start. It's off by default, because other tools may read your CSV files. See [Settings](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/settings.md#saving).

## Detect again

Changed a lot of values, or imported new data? Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md) and select **Detect types again**. CSV Dashboard guesses the type and format of every column afresh. Column names, labels, help texts and visibility stay. Review the result and select **Save** — or **Cancel** to keep what you had.

## When a guess is wrong

Open [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md), select the field and pick another type. Your values stay exactly as they are.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/validation-and-formats.md"><b>Validation and formats</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/media.md"><b>Images, audio and video</b></a></td>
</tr></table>

<!-- /guide:footer -->
