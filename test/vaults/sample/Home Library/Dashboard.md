---
csv-dashboard: true
---

# Home Library

Every book and audiobook on the shelf — what I've read, what I'm reading and what's next.

## Lists

| List    | File            | Open as | Icon      |
| ------- | --------------- | ------- | --------- |
| Books   | [[Books.csv]]   | card    | book-open |
| Authors | [[Authors.csv]] | card    | feather   |

## Reading in 2026

> [!metric] Books read
>
> - source: [[Books.csv]]
> - value: count
> - where: Status = Read and Finished >= 2026-01-01

> [!metric] Pages read
>
> - source: [[Books.csv]]
> - value: sum(Pages)
> - where: Status = Read and Finished >= 2026-01-01

> [!metric] Reading right now
>
> - source: [[Books.csv]]
> - value: count
> - where: Status = Reading

> [!progress] Reading challenge
>
> - source: [[Books.csv]]
> - value: count
> - where: Status = Read and Finished >= 2026-01-01
> - goal: 12

> [!chart] Books by genre
>
> - source: [[Books.csv]]
> - type: donut
> - group: Genre

> [!chart] Paper, ebook or audiobook
>
> - source: [[Books.csv]]
> - group: Format

> [!list] Up next
>
> - source: [[Books.csv]]
> - where: Status = Want to read
> - show: Author, Format

> [!list] Favourites
>
> - source: [[Books.csv]]
> - where: Tags = favourite
> - sort: Rating desc
> - show: Author, Rating
