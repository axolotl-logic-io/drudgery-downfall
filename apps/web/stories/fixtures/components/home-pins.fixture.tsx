import type { JSX } from "react";
import { HomePins } from "@/client/features/home/home-pins.tsx";
import type { HomePin, HomeSection } from "@/shared/domain/home/home-pins.ts";
import type { HomeSectionView } from "@/shared/presentation/home/home-section-view.ts";

function homePinsFixture({
  pins,
  sections,
}: {
  readonly pins: readonly HomePin[];
  readonly sections: Readonly<Record<HomeSection, HomeSectionView>>;
}): JSX.Element {
  return <HomePins savedPins={pins} sections={sections} />;
}

function pinBodyFixture({ id }: { readonly id: HomeSection }): JSX.Element {
  return <p>{`${id} body`}</p>;
}

export { homePinsFixture, pinBodyFixture };
