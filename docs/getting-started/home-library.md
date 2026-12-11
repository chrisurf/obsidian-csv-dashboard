<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · **[Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md)** · [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) › **Example: a home library**

<!-- /guide:header -->

# Example: a home library

Not every list is about work. The folder **Home Library** in the [sample vault](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md) keeps track of books: what's on the shelf, what you're reading, what you've finished and who wrote it. This page walks you through it, one everyday task at a time. The books and authors are made up.

## What's inside

| File              | What it holds                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `Books.csv`       | Sixteen books with cover, author, genre, format, status, stars, pages, dates, tags and notes. |
| `Authors.csv`     | Eight authors with photo, country, year of birth, website and notes.                          |
| `Dashboard.md`    | How many books you read this year, your reading challenge, genres and what's next.            |
| `Reading room.md` | A search, filter buttons and a board of your books — to browse and plan.                      |

Each book points to its author. That one link is all it takes: the author's card lists their books, and the dashboards can count by author.

## 1. See where you stand

Open **Dashboard.md**. Two tiles open the lists, and the numbers below answer the questions you'd ask: how many books did I read this year, how many pages, what am I reading right now, how far is my challenge of 12 books?

![The Home Library dashboard: tiles for books and authors, books read, pages read, the reading challenge and books by genre](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/library-dashboard.png)

Click **Books** to open the list. Click a number to open the books behind it as a table.

## 2. Look at all your books

**Books.csv** as a table shows the whole shelf at a glance. The author is a link: click it to open that author.

![The Books table with cover, author, genre, format and status](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/library-books.png)

Click a column header to sort, for example by **Status**. Use the funnel to show only what you need, such as the books you want to read (see [Filter records](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/filters.md)).

## 3. Add a new book

Select **+** at the top right. An empty form opens:

![A new, empty book form with Title, Author, Status and Save marked](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/library-new-book.png)

1. Type the **title**.
2. Select **Link record** next to **Author** and pick the author from the list. A new author? Select **New record** instead and add them right there.
3. Pick a **status**, such as _Want to read_.
4. Select **Save**.

The book is in the file now, and the dashboard counts it at once.

## 4. Finish a book

Done reading? Open the book in the form (the **Form** button, or **Edit** on its card):

![A book's form with Status, Finished and Rating marked](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/library-finish-book.png)

1. Set **Status** to _Read_.
2. Pick the date in **Finished**.
3. Give it stars under **Rating**.

Each change is saved right away, and you can [undo](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/undo.md) it. Go back to the dashboard: **Books read** and the **reading challenge** went up by one.

## 5. See everything by one author

Open **Authors.csv** and step to an author. Under their details, the card lists every book that links to them:

![An author's card with the list of their books and the link and plus buttons](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/library-author-card.png)

1. **Books** — click one to open it.
2. **Link** picks an existing book for this author, **+** adds a new book with the author already filled in.

## 6. Browse and plan in the reading room

Open **Reading room.md**. Type into the search to find a book or an author. Click a genre or a format to see only those books — every widget below follows. On the board, drag a book from _Want to read_ to _Reading_.

![The Reading room: a search, genre and format buttons, numbers and a board of books by status](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/dashboard-reading-room.png)

[Example dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/examples.md#reading-room--look-things-up) explains how this page is written.

## Make it your own

- **Your own books:** delete the sample rows in the table (right-click a row, **Delete**), or start fresh with **New database** and the **Blank** template.
- **Who borrowed what:** the column **Lent to** is already there. Fill it in, then filter by **is not empty** to see every book that's out.
- **Another kind of list:** the same pattern works for records, board games, plants or recipes — one file for the things, one for who made them, linked by a column.

Next: set up a list of your own, one task at a time, in [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/sample-vault.md"><b>The sample vault: Mia's Kitchen</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/overviews.md"><b>Databases and dashboards overviews</b></a></td>
</tr></table>

<!-- /guide:footer -->
