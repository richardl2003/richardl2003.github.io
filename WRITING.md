# Adding to the site

Everything on the site comes from the notes in `content/`. Write in Obsidian, then publish as usual. The post list, the map, the links panel, Starred and the library all update themselves.

## A post

Add a note to `content/writing/`:

```markdown
---
title: Resilience
description: Pressure, and deleting social apps
date: 2026-05-18
---
```

- `description` is the line under the title in the post list. Around 35 characters fits on one line. Without it, the post's opening words are used.
- `starred: true` adds the post to Starred writing.
- Link to another post with `[[weekly-update-15|Resilience]]`. The two are joined on the map, and the older post shows the sentence that mentions it.

## Something you read, listened to or watched

Each list is one file in `content/library/`: `books.md`, `podcasts.md`, `blogs.md`, `movies.md` and `videos.md`. Add a line under the year you finished it, or under a heading like "Want to read":

```markdown
## 2027

- The Good Life by Robert Waldinger
- [Trust at Scale](https://example.com) from Disruptors
```

- A list appears on the site with its first entry. Headings with nothing under them stay hidden.
- Write books, blogs and movies as "Title by Someone", and podcasts and videos as "Title from Somewhere".

## A note about one of them

Only when you have something to say. Put the note in `content/library/notes/` and link to it at the end of its line:

```markdown
- The Good Life by Robert Waldinger [[The Good Life|My note]]
```

Start from `content/templates/Library Note.md`:

```markdown
---
author: Robert Waldinger
url:
last: 2027-01-10
---

A few lines on what stuck.
```

- Notes made with the Book or Podcast Episode template in your main vault work as they are: `author`, `show`, `url` and `last` are read, and other properties are ignored. `director` and `channel` work too.
- Link to a post from the note, and the two are joined on the map.

## A new kind of list

Add a file to `content/library/`, for example `recipes.md`, with a `title` and an `order` (where it goes among the others). It gets its own tab in the library and its own link in the introduction.

## The introduction

`content/index.md`. The line about the library is added at the end of its list once the library has something in it.

## Checking your changes

`npx quartz build --serve`, then open http://localhost:8080.

## Where the design lives

- `quartz/components/frames/WindowFrame.tsx`: what is on the page
- `quartz/util/site.ts`: what counts as a post, a list or a note, and the map's layout
- `quartz/components/scripts/window.inline.ts`: tabs, search and keys
- `quartz/plugins/emitters/linkPreviews.tsx`: the image shown when a link is shared
- `quartz/styles/custom.scss` and the colours in `quartz.config.yaml`: the look
