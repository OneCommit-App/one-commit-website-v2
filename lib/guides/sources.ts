/**
 * Every rule or number on a guide page points at one of these. `checked` is the day
 * someone opened the document and read the line, not the day the page was edited.
 */
export type Source = { id: string; label: string; url: string; checked: string }

const checked = "December 26, 2026"
const checkedAgain = "December 27, 2026"

export const sources = {
  ncaaGuide: {
    id: "ncaa-guide",
    label: "NCAA, 2026-27 Guide for the College-Bound Student-Athlete",
    url: "https://s3.amazonaws.com/fs.ncaa.org/Docs/eligibility_center/Student_Resources/CBSA.pdf",
    checked: checkedAgain,
  },
  d1Calendar: {
    id: "d1-calendar",
    label: "NCAA, 2026-27 Division I cross country and track recruiting calendar",
    url: "https://ncaaorg.s3.amazonaws.com/compliance/recruiting/calendar/2026-27/2026-27D1Rec_XCTFRecruitingCalendar.pdf",
    checked,
  },
  d1Cabinet: {
    id: "d1-cabinet",
    label: "NCAA Division I Cabinet report, October 2026 (Proposal 2026-49)",
    url: "https://ncaaorg.s3.amazonaws.com/committees/d1/cabinet/Oct2026D1Cabinet_Report.pdf",
    checked,
  },
  d1Oversight: {
    id: "d1-oversight",
    label: "NCAA Division I Track and Field and Cross Country Oversight Committee report, June 2026",
    url: "https://ncaaorg.s3.amazonaws.com/championships/sports/crosstrack/d1/common/June2026D1XTF_Report.pdf",
    checked,
  },
  d1Manual: {
    id: "d1-manual",
    label: "NCAA Division I Manual, Bylaw 13 (this link is the 2021-22 edition; we also read the visit dates, 13.6.2.1.1 and 13.7.1.1, in the 2025-26 edition)",
    url: "https://ncaaorg.s3.amazonaws.com/compliance/sar/d1/2021-22D1_NCAA-Manual.pdf",
    checked,
  },
  d1House: {
    id: "d1-house",
    label: "NCAA, House settlement questions and answers, May 2026",
    url: "https://ncaaorg.s3.amazonaws.com/governance/d1/legislation/May2026D1Gov_PhaseEightSetQuestionandAnswer.pdf",
    checked,
  },
  d1Rosters: {
    id: "d1-rosters",
    label: "NCAA, 2026–27 Division I Manual, Bylaw 17.2 (roster limits by sport, PDF listing)",
    url: "https://ncaapublications.com/products/2026-27-ncaa-division-i-manual-pdf",
    checked: checkedAgain,
  },
  d2Guide: {
    id: "d2-guide",
    label: "NCAA, 2026-27 Division II off-campus recruiting guide",
    url: "https://ncaaorg.s3.amazonaws.com/compliance/recruiting/calendar/2026-27/2026-27D2REC_RecGuide.pdf",
    checked,
  },
  d2GuidePrior: {
    id: "d2-guide-prior",
    label: "NCAA, 2025-26 Division II recruiting guide (communication rule)",
    url: "https://ncaaorg.s3.amazonaws.com/compliance/recruiting/calendar/2025-26/2025-26D2REC_RecGuide.pdf",
    checked,
  },
  d2Manual: {
    id: "d2-manual",
    label: "NCAA Division II Manual, 2020-21, Bylaw 13.7.1 on unofficial visits (a copy kept by Texas A&M International University)",
    url: "https://www.tamiu.edu/athleticcompliance/documents/d221.pdf",
    checked: checkedAgain,
  },
  d2Aid: {
    id: "d2-aid",
    label: "NCAA, Division II athletics scholarships",
    url: "https://www.ncaa.org/division-ii/governance/membership-and-institutional-resources/athletics-scholarships/",
    checked,
  },
  d3Participation: {
    id: "d3-participation",
    label: "NCAA, 2026–27 Division III Manual, Bylaws 14.2.4.1 and 14.2.4.2 (seasons of participation)",
    url: "https://dxbhsrqyrr690.cloudfront.net/sidearm.nextgen.sites/jcusports.com/documents/2026/9/22/2026-27_NCAA_Division_III_Manual.pdf#page=83",
    checked: checkedAgain,
  },
  d3Workbook: {
    id: "d3-workbook",
    label: "NCAA Division III recruiting quick reference guide, pages 97 and 98",
    url: "https://ncaaorg.s3.amazonaws.com/governance/d3/ad_orient/D3Gov_NewADWorkbook.pdf",
    checked,
  },
  ncaaFacts: {
    id: "ncaa-facts",
    label: "NCAA, Recruiting Facts",
    url: "https://ncaaorg.s3.amazonaws.com/compliance/recruiting/NCAA_RecruitingFactSheet.pdf",
    checked,
  },
  ncaaOdds: {
    id: "ncaa-odds",
    label: "NCAA, Estimated Probability of Competing in College Athletics",
    url: "https://ncaaorg.s3.amazonaws.com/research/pro_beyond/RES_ProbabilityBeyondHSFiguresMethod.pdf",
    checked,
  },
  ncaaParticipation: {
    id: "ncaa-participation",
    label: "NCAA, Sports Sponsorship and Participation Rates Report, 2024-25 (women’s outdoor track counts)",
    url: "https://ncaaorg.s3.amazonaws.com/research/sportpart/2025RES_SportsSponsorshipParticipationRatesReport.pdf",
    checked: checkedAgain,
  },
  ncaaRules: {
    id: "ncaa-rules",
    label: "NCAA track and field rules book, 2027 and 2028",
    url: "https://ncaaorg.s3.amazonaws.com/championships/sports/crosstrack/rules/PRXTF_RulesBook.pdf",
    checked,
  },
  hurdles: {
    id: "hurdles",
    label: "NFHS and USATF hurdle heights and placement",
    url: "https://assets.nfhs.org/umbraco/media/7213496/rule-comparison-document-24-25-final-v2.pdf",
    checked,
  },
  implements: {
    id: "implements",
    label: "Michigan High School Athletic Association, 2025 field event rules",
    url: "https://www.mhsaa.com/sites/default/files/Track%20Field-Boys/2025/Field-Events-and-MS-2025.pdf",
    checked,
  },
  xcD1: {
    id: "xc-d1",
    label: "NCAA Division I cross country championships, 2026 to 2028 host specifications",
    url: "https://ncaaorg.s3.amazonaws.com/championships/marketing/bids/2026-28BidSpec/2026-28D1XCC_BID_SPECS.pdf",
    checked,
  },
  xcD2: {
    id: "xc-d2",
    label: "NCAA Division II cross country manual, 2026-27",
    url: "https://ncaaorg.s3.amazonaws.com/championships/sports/crosstrack/d2/crosscountry/2026-27DIIXCC_PrechampsManual.pdf",
    checked,
  },
  xcD3: {
    id: "xc-d3",
    label: "NCAA Division III cross country manual, 2026-27",
    url: "https://ncaaorg.s3.amazonaws.com/championships/sports/crosstrack/d3/crosscountry/2026-27D3XCC_PreChampsManual.pdf",
    checked,
  },
  naiaHandbook: {
    id: "naia-handbook",
    label: "NAIA Official Handbook, 2026-27",
    url: "https://www.naia.org/wp-content/uploads/2026/07/2026_Official_Handbook.pdf",
    checked,
  },
  naiaRecruiting: {
    id: "naia-recruiting",
    label: "NAIA, Basics of recruiting for coaches",
    url: "https://interpretations.naia.org/basics-of-recruiting-for-naia-coaches/",
    checked,
  },
  naiaStudents: {
    id: "naia-students",
    label: "NAIA, High school students",
    url: "https://www.naia.org/student-athletes/prospective/high-school-students/",
    checked: checkedAgain,
  },
  njcaaBylaws: {
    id: "njcaa-bylaws",
    label: "NJCAA Handbook, bylaws on athletic aid (January 2024 copy)",
    url: "https://d2o2figo6ddd0g.cloudfront.net/a/3/eby9itas2u571l/NJCAA_Handbook_-_Bylaws_01-08-24.pdf",
    checked,
  },
} satisfies Record<string, Source>

export type SourceKey = keyof typeof sources
