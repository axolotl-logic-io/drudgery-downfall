"use client";

import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type JSX,
  type KeyboardEvent,
  use,
  useCallback,
  useId,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { NativeSelect } from "@/components/base/field-control.tsx";
import type { Icon } from "@/components/base/icon.tsx";
import type { TileEdge } from "@/components/base/placement-target.ts";
import {
  type Reorder,
  ReorderContext,
  type ReorderTile,
} from "@/components/base/reorder-context.ts";
import { REORDER_COPY } from "@/copy/shared/reorder.ts";

const TILE_EDGES: readonly {
  readonly edge: TileEdge;
  readonly icon: ComponentPropsWithoutRef<typeof Icon>["name"];
}[] = [
  { edge: "above", icon: "chevron-up" },
  { edge: "left", icon: "chevron-left" },
  { edge: "right", icon: "chevron-right" },
  { edge: "below", icon: "chevron-down" },
];

// The controls that place the selected tile id next to another tile;
// nothing while id isn't selected.
function TilePlacement({ id }: { readonly id: string }): JSX.Element | null {
  const reorder = use(ReorderContext);
  if (reorder?.selected !== id) {
    return null;
  }
  return <TilePlacementControls id={id} reorder={reorder} />;
}

function TilePlacementControls({
  id,
  reorder,
}: {
  readonly id: string;
  readonly reorder: Reorder;
}): JSX.Element | null {
  const [targetId, setTargetId] = useState<string | undefined>();
  const selectId = useId();
  const source = reorder.tiles.find((tile) => tile.id === id);
  const targets = reorder.tiles.filter((tile) => tile.id !== id);
  const target = targets.find((tile) => tile.id === targetId) ?? targets[0];
  const select = useCallback((event: ChangeEvent<HTMLSelectElement>): void => {
    setTargetId(event.currentTarget.value);
  }, []);
  const keyDown = useCallback(
    (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        reorder.closePlacement();
      }
    },
    [reorder],
  );
  if (source === undefined || target === undefined) {
    return null;
  }
  return (
    <fieldset className="flex min-w-0 flex-wrap items-center gap-y-1 rounded-control border border-primary bg-field px-2">
      <legend className="sr-only">{REORDER_COPY.reorder(source.label)}</legend>
      <label
        className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm"
        htmlFor={selectId}
      >
        <span className="shrink-0">{REORDER_COPY.relativeTo}</span>
        <NativeSelect
          id={selectId}
          className="min-h-target min-w-0"
          value={target.id}
          onChange={select}
          onKeyDown={keyDown}
          options={targets.map((tile) => ({
            value: tile.id,
            label: tile.label,
          }))}
        />
      </label>
      <div className="flex flex-wrap">
        {TILE_EDGES.map(({ edge, icon }) => (
          <TilePlacementButton
            key={edge}
            target={target}
            edge={edge}
            icon={icon}
            place={reorder.placeTile}
            onKeyDown={keyDown}
          />
        ))}
      </div>
    </fieldset>
  );
}

function TilePlacementButton({
  target,
  edge,
  icon,
  place,
  onKeyDown,
}: {
  readonly target: ReorderTile;
  readonly edge: TileEdge;
  readonly icon: (typeof TILE_EDGES)[number]["icon"];
  readonly place: Reorder["placeTile"];
  readonly onKeyDown: (event: KeyboardEvent) => void;
}): JSX.Element {
  const choose = useCallback((): void => {
    place(target.id, edge);
  }, [edge, place, target.id]);
  const name = REORDER_COPY.place(edge, target.label);
  return (
    <Button
      variant="icon"
      icon={icon}
      label={name}
      onClick={choose}
      onKeyDown={onKeyDown}
    />
  );
}

export { TilePlacement };
