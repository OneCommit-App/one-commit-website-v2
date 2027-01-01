// Landing-page shortcuts for the 2024–25 team directory. The catalogue test
// recomputes these filtered counts so the story needs no 4.6 MB JSON request.
// The full search includes other associations as well.
export const directoryLevels = [
  { code: "D1", schools: 355 },
  { code: "D2", schools: 282 },
  { code: "D3", schools: 387 },
  { code: "NAIA", schools: 196 },
  { code: "NJCAA", schools: 195 },
] as const
