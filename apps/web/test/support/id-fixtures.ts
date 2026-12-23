// Domain ids for tests, which cannot write a branded id as a literal. Each
// fixture makes a new random id, or the id that a given value names, and
// throws instead of returning undefined, so a test reads like the fixture it
// builds. Add a fixture for a new id type as one more `idFixture` line.

import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  USER_ID,
  type UserId,
} from "@/domain/shared/ids.ts";

// Makes the id that value names, by default a new random UUID; throws,
// naming the fixture and the value, if it names none.
type IdFixture<Id> = (value?: string) => Id;

// The fixture called fixtureName that makes ids with parse.
function idFixture<Id>(
  fixtureName: string,
  parse: (value: string) => Id | undefined,
): IdFixture<Id> {
  return (value: string = crypto.randomUUID()): Id => {
    const id = parse(value);
    if (id === undefined) {
      throw new Error(`${fixtureName}: "${value}" is not a valid id`);
    }
    return id;
  };
}

const userIdFixture: IdFixture<UserId> = idFixture(
  "userIdFixture",
  (value) => USER_ID.safeParse(value).data,
);
const grimoireIdFixture: IdFixture<GrimoireId> = idFixture(
  "questIdFixture",
  (value) => GRIMOIRE_ID.safeParse(value).data,
);

const passageIdFixture: IdFixture<PassageId> = idFixture(
  "listIdFixture",
  (value) => PASSAGE_ID.safeParse(value).data,
);

export { grimoireIdFixture, passageIdFixture, userIdFixture };
