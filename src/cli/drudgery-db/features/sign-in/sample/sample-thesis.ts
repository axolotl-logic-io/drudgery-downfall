import type { SampleEssay, SampleReading } from "./sample-goal.ts";

const WEEKDAYS = [1, 2, 3, 4, 5];
const SATURDAY = [6];

const FLOOD_CHAPTER: SampleEssay = {
  name: "Chapter 2: The flood on the Alder",
  days: WEEKDAYS,
  wordGoal: 1500,
  pace: 0.3,
  notes: [
    "Ask the town archive for the school’s attendance book. It might show when families came back.",
    "The mill’s owner and the newspaper disagree about the hour. Say so, and give both.",
    "Move the part about the new bridge to Chapter 3?",
  ],
  sections: [
    {
      name: "The river before the flood",
      paragraphs: [
        "The Alder is a short river. It falls from the hills in less than a day, and it reaches the towns on the plain before anyone there has seen rain. People who lived beside it knew this. They marked high water on the walls of their houses, and the oldest mark in the village of Lower Alder is above a kitchen door.",
        "The river also gave the towns their work. Two mills stood at the bend, and a third was being built. Each needed a weir, which is a low wall that holds the water back. Each weir slowed the river and let mud settle behind it. By the year of the flood, the bed of the river at the bend was higher than the main street.",
        "The mill owners knew that the bed was rising. Their letters mention it in three different years, always as a cost. They paid to have the mud dug out near the wheels, where it slowed their work. Nobody paid to have it dug out beside the houses, because nobody could agree whose task it was.",
      ],
    },
    {
      name: "The night that the water rose",
      paragraphs: [
        "Rain fell in the hills for two days before the flood. The stationmaster wrote it down because the trains were late. His book is the best record that we have of that week, and it was never meant to be a record of the weather. He notes the rain, the wind, and the hour when the line was closed.",
        "The first weir failed a little before midnight. The water behind it reached the second weir within minutes, and the two together were too much for the third. People on the main street heard a sound that several of them compared to a train. The line had been closed since the afternoon.",
        "Most of the people who lived at the bend were awake. They had carried their furniture upstairs in the evening, as they did every spring. This habit saved lives. The families who had moved to the town for work at the new mill didn’t know it, and their street was the lowest of all.",
      ],
    },
    {
      name: "Who was counted afterwards",
      paragraphs: [
        "The town council counted its losses in the week after the flood. It counted bridges, animals, and bags of flour. It gave the number of houses that had fallen and the value of each. It listed the people who had died by name, except for eleven who were listed by the name of the mill that employed them.",
        "I use three other sources to find those eleven people. The first is the register of the church. The second is a list of wages from the mill, which ends on the day before the flood. The third is a set of letters that arrived in the following months, from families who asked where their relatives were.",
        "Together these sources name nine of the eleven. They also show where each person lived, and that is the reason for the maps in the next chapter. Seven of the nine lived on the same short street. It doesn’t appear in the council’s account at all.",
      ],
    },
  ],
};

const MAP_CHAPTER: SampleEssay = {
  name: "Chapter 3: Maps of the water",
  days: [],
  wordGoal: 2000,
  pace: 0.1,
  notes: ["Draw the street from the wage list before writing this part."],
  sections: [
    {
      name: "How the maps were made",
      paragraphs: [
        "Each map in this chapter shows the same square kilometre. The first shows the height of the land. The second shows the height of the water, which I took from the marks that people left on their walls.",
      ],
    },
    { name: "The street that isn’t on the map", paragraphs: [] },
    { name: "What the maps can’t show", paragraphs: [] },
  ],
};

const FLOOD_READING: SampleReading = {
  collection: "Flood history",
  days: SATURDAY,
  books: [
    { author: "Alvarez, Ines", title: "Rivers and the Towns beside Them", read: 75 },
    { author: "Brandt, Karl", title: "A Short History of the Water Mill", read: 54 },
    { author: "Chaudhry, Amina", title: "Who Gets Counted: Records after Disaster", read: 33 },
    { author: "Dube, Thandi", title: "Reading High-Water Marks", read: 19 },
    { author: "Eriksen, Nora", title: "Weirs, Mud and Money", read: 12 },
    { author: "Fontaine, Luc", title: "Maps That Leave People Out" },
    { author: "Grady, Siobhan", title: "Letters to a Flooded Town" },
    { author: "Hosseini, Dara", title: "The Railway and the Rain" },
  ],
};

export { FLOOD_CHAPTER, FLOOD_READING, MAP_CHAPTER };
