---
csv-dashboard: true
---

# Reading room

Look something up, plan what to read next and see who wrote what. The search, the genre and format buttons and a click on any chart bar narrow everything below.

> [!search] Find a book or an author
>
> - source: [[Books.csv]], [[Authors.csv]]
> - show: Author, Status
> - filter: on

> [!filter] Genre
>
> - source: [[Books.csv]]
> - field: Genre

> [!filter] Format
>
> - source: [[Books.csv]]
> - field: Format

> [!metric] Books
>
> - source: [[Books.csv]]
> - value: count
> - icon: library

> [!metric] Pages read
>
> - source: [[Books.csv]]
> - value: sum(Pages)
> - where: Status = Read
> - icon: book-open-check

> [!metric] Average rating
>
> - source: [[Books.csv]]
> - value: avg(Rating)
> - where: Rating is not empty
> - icon: star

> [!board] On the shelf
>
> - source: [[Books.csv]]
> - group: Status
> - order: Want to read, Reading, Read
> - sort: Rating desc, Title
> - show: Author, Format

> [!list] Best of each genre
>
> - source: [[Books.csv]]
> - group: Genre
> - sort: Rating desc, Pages desc
> - show: Author, Rating
> - limit: 2

> [!chart] Read by genre
>
> - source: [[Books.csv]]
> - type: donut
> - group: Genre
> - where: Status = Read

> [!graph] Authors and their books
>
> - source: [[Authors.csv]], [[Books.csv]]
> - labels: always
