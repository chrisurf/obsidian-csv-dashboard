---
csv-dashboard: true
---

# Deal pipeline

Every collaboration from the first request to the paid invoice. Drag a card to the next column when a deal moves on. Click a status, a brand or a category to focus on it — every widget follows.

> [!search] Find a deal or a message
>
> - source: [[Collaborations.csv]], [[Messages.csv]]
> - show: Brand, Status
> - filter: on

> [!filter] Status
>
> - source: [[Collaborations.csv]]
> - field: Status

> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category

> [!filter] Paid
>
> - source: [[Collaborations.csv]]
> - field: Paid

> [!metric] Deals
>
> - source: [[Collaborations.csv]]
> - value: count
> - icon: handshake

> [!metric] Booked
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - icon: wallet

> [!metric] Waiting for payment
>
> - source: [[Collaborations.csv]]
> - value: sum(Fee)
> - where: Status = Posted and Paid = no
> - icon: hourglass

> [!board] Pipeline
>
> - source: [[Collaborations.csv]]
> - group: Status
> - order: Requested, Confirmed, In production, Posted
> - sort: Post date asc
> - show: Brand, Fee, Post date

> [!list] Deals per brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - sort: Post date desc
> - show: Package, Status
> - limit: 3

> [!chart] Fees by package
>
> - source: [[Collaborations.csv]]
> - group: Package
> - value: sum(Fee)

> [!list] Messages to answer, by channel
>
> - source: [[Messages.csv]]
> - where: Status != Done
> - group: Channel
> - sort: Received asc
> - show: Brand, Received
