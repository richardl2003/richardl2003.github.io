---
title: Richard Li
description: Weekly reflections, essays, and notes by Richard Li.
---

## Recent writing

```base
filters:
  and:
    - file.inFolder("writing")
    - file.name != "index"
formulas:
  post: file.asLink(title)
  published: date.format("MMM D, YYYY")
views:
  - type: list
    name: Recent writing
    order:
      - formula.post
      - formula.published
    sort:
      - property: date
        direction: DESC
    limit: 5
    markers: none
```

[[writing/index|All writing]]
