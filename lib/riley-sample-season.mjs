// The season of every team count in riley-sample.json and in the school
// catalogue it is drawn from. The home sample reads it from here, and
// scripts/riley-after-race.test.mjs fails if a data refresh leaves it behind.
export const teamSeason = "2024–25"
// IPEDS and College Scorecard cover separate populations and can refresh
// independently of EADA. Never infer either year from an athletics season.
export const degreeYear = "2024–25"
// IPEDS first-major tuples are oldest first. Keep the overview and all
// three column labels tied to the same last academic year.
export const degreeYears = Object.freeze([2,1,0].map(offset=>{
  const year=Number(degreeYear.slice(0,4))-offset
  return year+"–"+String(year+1).slice(-2)
}))
export const priceYear = "2024–25"
