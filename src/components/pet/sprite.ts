// Rows are zero-based. Each row spans the full width of the sheet.
export const sprite = {
  url: "/pet/oc.webp?v=red-bob",
  frames: 2,
  rows: 6,
  actions: {
    idle: [0, 3100],
    walking: [1, 420],
    sleeping: [2, 2600],
    feedback: [3, 520],
    dragging: [4, 640],
    interacting: [5, 900],
    waving: [5, 660],
    coding: [2, 2600],
    music: [0, 3100],
    annoyed: [0, 3100],
    boxing: [0, 3100],
    landing: [0, 3100],
    tripping: [1, 380],
    leaving: [1, 300],
  },
} as const;
