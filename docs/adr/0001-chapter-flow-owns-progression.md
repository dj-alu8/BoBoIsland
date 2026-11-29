# The chapter flow decides what comes next, scenes never do

Scenes report only that they are done and what happened (a Trip, a picnic spot, ...). The chapter flow module holds each 章節's sequence of 步驟 as a declarative table, keeps the chapter's in-progress state, and decides the next scene and its input. Side trips such as the forest 自由兜風 are one-step tables in the same module. We chose this because "which chapter are we in" had drifted into three encodings (route id, a `chapter` parameter on Photo, a global test report) and every new chapter meant editing about six scenes.

## Considered Options

- **Each scene names its successor** (the original shape): simplest for one chapter, but chapter branches spread into every shared scene (Drive, Photo, Title).
- **A hand-written `next()` switch**: centralised, but the chapter's shape is code rather than data, so it cannot be read or tested as a list of steps.

## Consequences

- A new chapter is a new table plus any new scenes; shared scenes such as Drive and Photo stay chapter-agnostic, and receive what differs (route, photo content, title) as input.
- Story rules about progress (what counts as a chapter being done, first completion) live in the flow module, not in `Storage`, which only reads and writes the device.
