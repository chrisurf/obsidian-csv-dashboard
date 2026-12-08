<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · **[Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md)** · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) › **Images, audio and video**

<!-- /guide:header -->

# Images, audio and video

Records can carry pictures, sound and video: a photo of a contact, a product shot, a voice memo from a customer call, a short demo video. CSV Dashboard shows them on the card and in the form.

## Field types

| Type      | Shows                                  | Detected from                                                            |
| --------- | -------------------------------------- | ------------------------------------------------------------------------ |
| **Image** | The picture                            | `.png`, `.jpg`, `.gif`, `.webp`, `.svg` …, or names like _Photo_, _Logo_ |
| **Audio** | A player                               | `.mp3`, `.m4a`, `.wav`, `.ogg`, `.flac` …                                |
| **Video** | A player                               | `.mp4`, `.webm`, `.mov` …                                                |
| **File**  | A link that opens the file in Obsidian | —                                                                        |

## What to write in the cell

Any of these works:

- **A path relative to the CSV's folder** — `media/amelia.svg` next to `Customers.csv`.
- **A path from the root of the vault** — `Attachments/amelia.svg`.
- **A wikilink** — `[[amelia.svg]]`, found like any link in Obsidian.
- **A web address** — `https://example.com/photo.jpg`.

## Choose a file

In the form, select the folder button next to a media field to pick a file from your vault. CSV Dashboard writes its path for you. A preview appears above the path as soon as the file is found.

## The picture on the card

Pick one image field as the card's **Image field** in [Configure fields](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/configure-fields.md#the-database-entry). It's shown large in the card header.

A record without a picture gets its initials on a colored background, so every card still looks complete:

![A card without a photo shows the initials](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-default-image.png)

## When a file is missing

If a path points to a file that doesn't exist — it was renamed, moved or never there — CSV Dashboard shows a **File not found** placeholder with the path, instead of an empty space or a broken icon. Fix the path in the form and the picture appears.

![A broken photo link shows File not found with the path](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-missing-image.png)

## Good to know

- CSV Dashboard never copies or changes your media files; the CSV only holds the path.
- Web addresses are loaded from the internet when the card is shown. Use vault files if you want everything offline.

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/automatic-detection.md"><b>Automatic detection</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md"><b>Relations</b></a></td>
</tr></table>

<!-- /guide:footer -->
