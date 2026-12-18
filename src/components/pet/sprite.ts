// Rows are zero-based. Each row spans the full width of the sheet.
export const sprite = {
  url: "/pet/oc.webp?v=apple-oc-1",
  frames: 2,
  rows: 6,
  actions: {
    idle: [0, 3100],
    walking: [1, 420],
    sleeping: [2, 2600],
    feedback: [3, 520],
    dragging: [4, 640],
    interacting: [5, 900],
  },
} as const;
