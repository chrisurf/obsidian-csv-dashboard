---
csv-dashboard: true
---

# Who works with whom

Mia's brands, packages, deals and messages as a graph. Point at a dot to see what it is linked to, drag dots around, and click one to open it. Pick a brand category to fade out the rest.

> [!filter] Brand category
>
> - source: [[Brands.csv]]
> - field: Category

> [!graph] Brands and the packages they booked
>
> - source: [[Brands.csv]], [[Packages.csv]]
> - via: [[Collaborations.csv]]
> - orphans: hide
> - labels: always

> [!graph] Everything around Bloom Oat Drinks
>
> - source: [[Brands.csv]], [[Collaborations.csv]], [[Packages.csv]], [[Messages.csv]]
> - start: Bloom Oat Drinks
> - depth: 2

> [!graph] The whole business
>
> - source: [[Brands.csv]], [[Collaborations.csv]], [[Packages.csv]], [[Messages.csv]]
> - height: 520
