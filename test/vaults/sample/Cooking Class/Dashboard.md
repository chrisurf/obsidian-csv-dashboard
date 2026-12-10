---
csv-dashboard: true
---

# Cooking Class

A home cooking course in four chapters. Some lessons need others first — the pasta needs the dough, the lasagne needs the pasta and two sauces.

| List    | File            | Open as | Icon     |
| ------- | --------------- | ------- | -------- |
| Lessons | [[Lessons.csv]] | card    | chef-hat |

> [!search] Find a lesson
>
> - source: [[Lessons.csv]]
> - show: Chapter
> - filter: on

> [!metric] Lessons done
>
> - source: [[Lessons.csv]]
> - value: count
> - where: Status = Done

> [!metric] Minutes to go
>
> - source: [[Lessons.csv]]
> - value: sum(Minutes)
> - where: Status != Done

> [!filter] Status
>
> - source: [[Lessons.csv]]
> - field: Status

> [!filter] Chapter
>
> - source: [[Lessons.csv]]
> - field: Chapter

> [!list] Course plan
>
> - source: [[Lessons.csv]]
> - group: Chapter
> - sort: Nr
> - show: Status

> [!board] Progress
>
> - source: [[Lessons.csv]]
> - group: Status
> - order: Next, In progress, Done
> - sort: Chapter, Nr
> - show: Chapter, Minutes

> [!flow] Learning path
>
> - source: [[Lessons.csv]]
> - relation: Requires
> - color: Chapter
> - show: Status

> [!flow] Before and after the lasagne
>
> - source: [[Lessons.csv]]
> - relation: Requires
> - start: Lasagne
> - depth: 2
> - color: Chapter

> [!graph] How the lessons connect
>
> - source: [[Lessons.csv]]
> - labels: always
