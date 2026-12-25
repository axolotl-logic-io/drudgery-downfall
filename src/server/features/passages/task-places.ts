import { type SQL, sql } from "drizzle-orm";

const NEXT_TASK: SQL = sql`(
  select following.id from tasks as following
  where following.passage_id = tasks.passage_id
    and following.position > tasks.position
  order by following.position, following.id
  limit 1
)`;

function placeBefore(
  passageId: SQL,
  neighbour: string | undefined,
): { readonly anchor: SQL; readonly position: SQL } {
  return {
    anchor: sql`
      anchor as (
        select position from tasks
        where id = ${neighbour ?? null}::uuid and passage_id = ${passageId}
      )
    `,
    position: sql`coalesce(
      (select position from anchor),
      (select max(position) + 1 from tasks where passage_id = ${passageId}),
      0
    )`,
  };
}

function makeRoomAfter(text: string, count: number): SQL {
  return sql`
    update tasks
    set
      text = case when tasks.id = ready.id
        then ${text} else tasks.text end,
      position = case when tasks.id = ready.id
        then tasks.position
        else tasks.position + ${count}::integer end
    from ready
    where tasks.passage_id = ready.passage_id
      and (tasks.id = ready.id or tasks.position > ready.position)
  `;
}

export { makeRoomAfter, NEXT_TASK, placeBefore };
