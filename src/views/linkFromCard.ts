/**
 * The "Records linking here" sections of a card: link an existing record of
 * the other database, or unlink one, without opening its form. The relation
 * field lives in that other database, so the change is saved there, in the
 * chosen record; the open record and its file never change.
 */

import { linkState, withLink, withoutLink } from "../data/linkRecords";
import { fieldLabel } from "../schema/types";
import { confirm } from "../ui/ConfirmModal";
import { createRecordInModal } from "../ui/NewRecordModal";
import { changeValue } from "../ui/recordChange";
import { RecordPickerModal } from "../ui/suggest";
import type { Backlink, ViewContext } from "./context";

/** Writes a relation value into a record of the linking database and saves that file. */
function saveLink(
  ctx: ViewContext,
  link: Backlink,
  row: number,
  value: string,
  label: string,
): Promise<boolean> {
  return changeValue(ctx.plugin, link.file, link.db, row, link.field.key, value, label);
}

/** Names of records of the open database, for "linked to …". */
function namesOf(ctx: ViewContext, ids: string[]): string {
  return ids
    .map((id) => {
      const r = ctx.db.rowById(id);
      return r >= 0 ? ctx.db.title(r, ctx.fmt) : id;
    })
    .join(", ");
}

/** Opens the search for records of `link.db` to link to record `row` of the open database. */
export function linkExisting(ctx: ViewContext, link: Backlink, row: number): void {
  const { db, field, file } = link;
  const myId = ctx.db.idOf(row);
  const myName = ctx.db.title(row, ctx.fmt);
  const recordName = db.schema.recordName?.toLowerCase() ?? "record";
  const multiple = !!field.relation?.multiple;

  const pick = async (r: number): Promise<void> => {
    const state = linkState(db, r, field, myId);
    if (state.kind === "linked") return;
    const name = db.title(r, ctx.fmt);
    if (state.kind === "elsewhere") {
      const answer = await confirm(
        ctx.app,
        `Link “${name}” here instead?`,
        `“${name}” is linked to ${namesOf(ctx, state.ids)}. Its ${fieldLabel(field)} can hold only one link, so it will point to “${myName}” instead.`,
        [
          { id: "cancel", label: "Cancel" },
          { id: "move", label: "Link here", cta: true },
        ],
      );
      if (answer !== "move") return;
    }
    await saveLink(
      ctx,
      link,
      r,
      withLink(db.get(r, field.key), myId, multiple),
      `“${name}” linked to “${myName}”`,
    );
  };

  new RecordPickerModal(ctx.app, {
    db,
    fmt: ctx.fmt,
    placeholder: `Search ${db.schema.name ?? file.basename} to link…`,
    // A record never links to itself (a relation within the same database).
    hide: (r) =>
      (file.path === ctx.file.path && r === row) || linkState(db, r, field, myId).kind === "linked",
    note: (r) => {
      const state = linkState(db, r, field, myId);
      return state.kind === "elsewhere" ? `Linked to ${namesOf(ctx, state.ids)}` : undefined;
    },
    onPick: pick,
    newLabel: `New ${recordName}`,
    onCreate: db.schema.idField
      ? (query) => void createRecordInModal(ctx.plugin, file, db, query, { [field.key]: myId })
      : undefined,
    several: true,
  }).open();
}

/** Removes the link from record `r` of `link.db` to record `row`; the record itself stays. */
export async function unlink(
  ctx: ViewContext,
  link: Backlink,
  r: number,
  row: number,
): Promise<void> {
  const { db, field } = link;
  const name = db.title(r, ctx.fmt);
  await saveLink(
    ctx,
    link,
    r,
    withoutLink(db.get(r, field.key), ctx.db.idOf(row)),
    `“${name}” unlinked from “${ctx.db.title(row, ctx.fmt)}”`,
  );
}
