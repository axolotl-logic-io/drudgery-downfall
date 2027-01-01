# Agent instructions

After you change a component, mark the stories that show the change as needing review:

```sh
npx needs-review "What changed" STORY_ID...
```

To find them, run `npx storybook tools stories changed`.
