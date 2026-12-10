<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Images, audio and video**

<!-- /guide:header -->

# Images, audio and video

Records can carry pictures, sound and video: the logo of a brand, the cover image of a package, a preview of a finished reel, a voice-over draft or the reel itself. CSV Dashboard shows them on the card and in the form.

## Field types

| Type      | Shows                                   | Detected from                                                                                                      |
| --------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Image** | The picture                             | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.bmp`, `.avif`, `.heic`, or names like _Logo_, _Photo_, _Cover_ |
| **Audio** | A player, with the file name above it   | `.mp3`, `.m4a`, `.wav`, `.ogg`, `.flac`, `.aac`, `.opus`                                                           |
| **Video** | A player                                | `.mp4`, `.webm`, `.mov`, `.mkv`, `.ogv`, `.m4v`                                                                    |
| **File**  | A link that opens the file in a new tab | `[[wikilinks]]` to other files, such as a PDF, or a column with mixed kinds of files                               |

In Mia's Kitchen, _Logo_ in `Brands.csv`, _Cover image_ in `Packages.csv` and _Preview_ in `Collaborations.csv` are image fields.

## What to write in the cell

Any of these works:

- **A path relative to the CSV's folder** — `media/bloom.svg` next to `Brands.csv`.
- **A path from the root of the vault** — `Mia's Kitchen/media/bloom.svg`.
- **A wikilink** — `[[bloom.svg]]`, found like any link in Obsidian.
- **A web address** — `https://example.com/photo.jpg`.

## Choose a file

In the form, select the **folder button** next to a media field to pick a file from your vault. The list only offers files of the field's kind — images for an image field, audio files for an audio field — and you can type to filter it. CSV Dashboard writes the path for you: relative to the CSV's folder when the file is inside it, otherwise from the root of the vault.

A preview appears above the path as soon as the file is found. You can also type or paste a path, a `[[wikilink]]` or a web address straight into the input.

## The picture on the card

Pick one image field as the card's **Image field** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry). It's shown large in the card header — the logo of _Bloom Oat Drinks_, for example.

Other media fields appear in the card's sections at full width: pictures as pictures, audio and video with a player. In the table, pictures show as small thumbnails, and audio, video and files as a chip with the file name.

## Records without a picture

A record without a picture gets its initials on a colored background, so every card still looks complete. _Fresh Fold Wraps_ has no logo yet and shows _FW_:

![The card of Fresh Fold Wraps with the initials FW instead of a logo](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-default-image.png)

The initials are the first letters of the first and the last word of the title — or the first two letters of a single word. The color comes from the name, so a record keeps its color. Databases without an image field show the initials too.

## When a file is missing

If a path points to a file that doesn't exist — it was renamed, moved or never there — CSV Dashboard shows a **File not found** placeholder with the path, instead of an empty space or a broken icon. The same happens when a web address can't be loaded. _Sunny Spice Market_ points to `media/missing-logo.png`, which isn't in the vault:

![The card of Sunny Spice Market: File not found with the path media/missing-logo.png](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-missing-image.png)

Fix the path in the form — or pick the file with the folder button — and the picture appears.

## Good to know

- CSV Dashboard never copies or changes your media files; the CSV only holds the path.
- Web addresses are loaded from the internet when the card is shown. Use vault files if you want everything offline.
- Video plays inline on iPhone and iPad, too.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md"><b>Automatic detection</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md"><b>Relations</b></a></td>
</tr></table>

<!-- /guide:footer -->
