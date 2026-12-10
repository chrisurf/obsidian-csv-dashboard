<!-- guide:header -->

[🏠 User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) · [Getting started](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/getting-started/README.md) · **[Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md)** · [Views](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/views/README.md) · [Fields and relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/README.md) · [Dashboards](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/dashboards/README.md) · [Customizing](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/customizing/README.md) · [Help](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/help/README.md)

📍 [User Guide](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/README.md) › [Step by step](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/README.md) › **Link two databases**

<!-- /guide:header -->

# Link two databases

A relation connects records of two databases — every collaboration to its brand, every message to the brand that sent it. This page sets one up from start to finish and shows how to use it from both sides. The example: _Brands_ and _Collaborations_ in Mia's Kitchen.

## Step 1: Decide where the link goes

The link is stored on the side where each record has **one** of the other. A collaboration has one brand; a brand has many collaborations. So the field _Brand_ goes into **Collaborations**. _Brands_ gets no new field — its cards will list the collaborations anyway. ([How it fits together](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/how-it-fits-together.md#which-side-holds-the-link) explains why.)

## Step 2: Give the other database an ID

A relation stores the **ID** of the linked record, not its name, so a brand can be renamed without breaking anything. Open _Brands_, select **Configure fields** and check the **Database** entry: **ID field** should be set, here to `id`. If it's empty, select **Add ID column** and **Save** — every brand gets a number.

## Step 3: Add the relation field

Open **Configure fields** in _Collaborations_. If the column is already there, select it; otherwise type **Brand** in **New field name** at the bottom of the list, choose the type **Relation** and select **+**. Then, under **Relation**:

![The Brand field of Collaborations: type Relation, linked database Brands, one record, shown field Title field](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/relation-setup.png)

1. **Linked database** — _Brands_. Databases in the same folder come first.
2. **Link to several records** — off: a collaboration has one brand. Turn it on when a record can link to many, such as a deal that covers several packages.
3. **Shown field** — leave it on **Title field** to see the brand's name. Pick another field to show something else, such as the contact person.

Select **Save**.

**Tip:** A column such as _Brand_ or _brand_id_ that already holds the IDs of _Brands.csv_ in the same folder is turned into a relation by itself — then there's nothing to do in this step but check it.

## Step 4: Link records

You can link a collaboration to its brand from three places. All three open the same search.

**In the form** of a collaboration, select **Link brand** under _Brand_ (once a brand is linked, the button says **Change**). Type a few letters and pick the brand:

![The search for a brand: every brand with its name and contact person, Bloom Oat Drinks first](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/record-picker.png)

**In the table**, double-click a _Brand_ cell (on a phone: tap the selected cell). The same search opens.

**On the brand's card**, think the other way round: _which collaborations belong to this brand?_ Select the **link** icon next to _Collaborations_, type, and pick one:

![On the card of Bloom Oat Drinks, the search for a collaboration to link, with Sunday sourdough found](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/link-existing.png)

The link is saved in the collaboration — its _Brand_ now says _Bloom Oat Drinks_. When the collaboration already had another brand, CSV Dashboard asks before it replaces it. **Shift-click** (or **Link several** on a phone) links one after the other.

**Not there yet?** Type the name and pick _Create “…”_ at the end of the list: a small form creates the brand and links it right away.

## Step 5: See it from the other side

Open a brand as a card and scroll down. Every database that links here has its own section — _Collaborations_ and _Messages_ — with the linked records, their dates, amounts and status:

![The card of Little Green Grocer with Collaborations (2) — Farmers' market salad and Autumn grocery haul — and Messages (2)](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/card-related.png)

- Select a record to open it.
- **+** creates a new collaboration with the brand already filled in.
- **×** next to a record removes the link — the collaboration itself stays.

## Step 6: Show values of the linked record

In a collaboration, you often want the brand's email at hand. Don't copy it into _Collaborations_ — add a **Lookup**:

1. In **Configure fields** of _Collaborations_, type **Brand email** in **New field name**, choose **Lookup** and select **+**.
2. **Relation** — _Brand_. **Field to show** — _Email_.
3. Select **Save**.

![A new lookup Brand email in Collaborations: it reads through the relation Brand and shows the brand's Email](https://raw.githubusercontent.com/chrisurf/obsidian-csv-dashboard/main/docs/images/lookup-setup.png)

The table, the form and the card of every collaboration now show the brand's email. Nothing is added to the file: when the brand changes its address, every collaboration shows the new one. You can filter and sort by a lookup, too.

## Step 7: Use it on a dashboard

A dashboard groups by a relation and shows names, not IDs:

```markdown
> [!chart] Earnings by brand
>
> - source: [[Collaborations.csv]]
> - group: Brand
> - value: sum(Fee)
```

More in [Build a dashboard](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/build-a-dashboard.md).

## When something doesn't work

| What you see                                     | What to do                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| A chip says _12 (not found)_                     | No brand has the ID `12`. Pick the right brand, or check the ID in _Brands_.                                  |
| The relation shows IDs, not names                | The linked database has no **Title field**, or the relation's **Shown field** is an ID. Set it in step 2 / 3. |
| _Add ID column to …_ appears in the relation     | The linked database has no ID yet. Select the button, then **Save**.                                          |
| The brand's card doesn't list its collaborations | The relation points to another file, or the collaborations hold names instead of IDs. Check step 3.           |

All details: [Relations](https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/fields/relations.md).

<!-- guide:footer -->

---

<table><tr>
<td align="left">← Previous<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/set-up-a-database.md"><b>Set up a database</b></a></td>
<td align="right">Next →<br><a href="https://github.com/chrisurf/obsidian-csv-dashboard/blob/main/docs/step-by-step/build-a-dashboard.md"><b>Build a dashboard</b></a></td>
</tr></table>

<!-- /guide:footer -->
