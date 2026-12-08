---
widgetbase: dashboard
---

# Sample CRM

Everything about our (made-up) customers in one place.

## Databases

| Database  | File              | Open as | Icon          |
| --------- | ----------------- | ------- | ------------- |
| Customers | [[Customers.csv]] | card    | users         |
| Products  | [[Products.csv]]  | table   | package       |
| Orders    | [[Orders.csv]]    | table   | shopping-cart |
| Support   | [[Support.csv]]   | form    | life-buoy     |

## Overview

> [!metric] Customers
>
> - source: [[Customers.csv]]
> - value: count
> - where: Status = Customer

> [!metric] Revenue
>
> - source: [[Orders.csv]]
> - value: sum(Amount)
> - where: Paid = yes

> [!metric] Open tickets
>
> - source: [[Support.csv]]
> - value: count
> - where: Status != Closed

> [!progress] Tickets closed
>
> - source: [[Support.csv]]
> - value: count
> - where: Status = Closed

> [!chart] Tickets by status
>
> - source: [[Support.csv]]
> - type: donut
> - group: Status

> [!chart] Revenue by customer
>
> - source: [[Orders.csv]]
> - group: Customer
> - value: sum(Amount)

> [!list] Latest orders
>
> - source: [[Orders.csv]]
> - sort: Order date desc
> - limit: 5
> - show: Customer, Amount, Paid
