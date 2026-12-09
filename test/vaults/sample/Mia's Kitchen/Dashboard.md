---
csv-dashboard: true
---

# Mia's Kitchen

Brand deals, packages and messages of a (made-up) food creator — all in one place.

## Databases

| Database       | File                   | Open as | Icon      |
| -------------- | ---------------------- | ------- | --------- |
| Brands         | [[Brands.csv]]         | card    | store     |
| Packages       | [[Packages.csv]]       | card    | package   |
| Collaborations | [[Collaborations.csv]] | table   | handshake |
| Messages       | [[Messages.csv]]       | table   | mail      |

## This year

> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category

> [!metric] Earned in 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01

> [!metric] Waiting for payment
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Status = Posted and Paid = no

> [!metric] New messages
>
> - source: [[Messages.csv]]
> - value: count
> - where: Status = New

> [!progress] Goal for 2026
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Paid = yes and Post date >= 2026-01-01
> - goal: 5000

> [!chart] Collaborations by status
>
> - source: [[Collaborations.csv]]
> - type: donut
> - group: Status

> [!chart] Earnings by brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - value: sum(Fee)
> - where: Paid = yes

> [!list] Next posts
>
> - source: [[Collaborations.csv]]
> - where: Post date >= today
> - sort: Post date asc
> - show: Brand, Package, Post date

> [!list] Latest messages
>
> - source: [[Messages.csv]]
> - sort: Received desc
> - show: Brand, Status
