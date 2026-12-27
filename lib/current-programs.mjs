// Reviewed 2026-12-12. Key exceptions by IPEDS UNITID. Absence of a
// notice means unchecked, never that an event, roster or opening is verified.
// Keep historical counts, campus identity and destinations separate.
export function sharedSquad(id) {
  if ([121257,121345].includes(id)) return "Pomona–Pitzer"
  if ([112260,115409,123165].includes(id)) return "Claremont–Mudd–Scripps"
  return ""
}

const notice=(title,line,href,hold=true)=>({title,line,href,hold})

export function programNotice(id,sport="",field="") {
  switch(id) {
    case 224323:
      if(sport==="xc") return
      return notice("Track discontinued",
        "The University of Dallas ended both track programs in July 2026. Cross country continues. The 2024–25 track counts are historical.",
        "https://udallasathletics.com/news/2026/7/21/general-university-of-dallas-announces-track-and-field-program-transition.aspx")
    case 198598:
      if(sport==="xc") return
      return notice("Track announced for spring 2027",
        "Greensboro College announced men’s and women’s track for spring 2027. That announcement doesn’t confirm indoor track or a current roster.",
        "https://usasouth.net/news/2026/7/9/general-greensboro-adding-mens-and-womens-track-competitive-cheer.aspx")
    case 123572:
      return notice("No current team confirmed",
        "Sonoma State plans to restart athletics in 2027–28. Its announcement lists cross country and omits track.",
        "https://president.sonoma.edu/articles/2026/message-president-campus-progress-and-athletics-update")
    case 166018:
      return notice("College closure",
        "Hampshire College has announced its closure. Treat these records as historical.",
        "https://www.hampshire.edu/offices/office-president/closure-information/general-questions")
    case 215691:
      return notice("Admissions closed",
        "Rosemont College has stopped accepting new students. Its records belong to Rosemont alone.",
        "https://rosemont.edu/college/office/admissions/")
    case 215743:
      return notice("Division changing",
        "Saint Francis University in Pennsylvania announced its move to Division III competition in fall 2026. The D1 label is historical. Check current membership and eligibility.",
        "https://www.francis.edu/D3Transition")
    case 112260:
      if(field==="26.0101") return notice("The science program changed",
        "Claremont McKenna’s former Keck biology pathway changed for new students. Review the current science program before using these degree counts.",
        "https://www.cmc.edu/joint-science-department")
      break
  }
  const joint=sharedSquad(id)
  if(!joint) return
  return notice("Shared team",
    joint+" competes as one program across campuses. Keep the colleges separate and count the team once.",
    joint==="Pomona–Pitzer"?"https://www.pitzer.edu/student-life/athletics-and-recreation":"https://www.cmc.edu/student-life/athletics",false)
}
