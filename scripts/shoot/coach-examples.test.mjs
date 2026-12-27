import assert from "node:assert/strict"
import test from "node:test"
import { changes, clock, emails, entered, improvement, indoor800, newBest, newTime, races, replies, replyExample, schools, trialSummary, trialVerdict } from "../../components/home/coach-examples.ts"

test("every hundredth uses the same conditional wording on screen and in spoken feedback", () => {
  for (const race of races) {
    for (let trial = race.min; trial <= race.max; trial++) {
      const report = trialSummary(race, trial)
      assert(report.startsWith((trial === race.mark ? "Avery’s best, " : "Trial time, ") + clock(trial)))
      assert(!report.includes("now in range"))
      for (const [index, band] of race.bands.entries()) {
        const [lower, upper] = band
        const words = trialVerdict(race, trial, band)
        assert.equal(words === "Would be in range", race.mark > upper && trial >= lower && trial <= upper)
        assert.equal(words === "Ahead of range", trial < lower)
        assert.equal(words.endsWith("outside"), trial > upper)
        assert(report.includes(schools[index] + " " + words.toLowerCase()))
      }
    }
  }
})

test("the 800 improvement crosses Hickory’s sample range only and never puts the goal in the draft", () => {
  assert.deepEqual([clock(indoor800.mark), clock(indoor800.goal), newTime, improvement],
    ["2:16.40", "2:15.80", "2:14.07", "2.33"])
  assert.deepEqual(changes, [{
    school: "Hickory College", range: "2:05.30–2:15.80",
    before: "0.60 s outside", after: "1.73 s inside", crossing: 60 / 233,
  }])
  for (const reply of replies.filter(row => row.distance === "800 m")) {
    assert(reply.text.includes(newTime))
    assert(!reply.text.includes(clock(indoor800.goal)))
    assert(!reply.text.includes(clock(indoor800.mark)))
  }
  const band = indoor800.bands[2]
  for (const [time, crossed] of [
    [band[0] - 1, false], [band[0], true], [newBest, true], [band[1], true], [band[1] + 1, false],
  ]) assert.equal(entered(indoor800.mark, time, band), crossed)
  assert.equal(entered(band[1], newBest, band), false)
  assert.equal(entered(newBest, indoor800.mark, band), false)
})

test("each update points to existing work without claiming that Avery sent or changed it", () => {
  assert.deepEqual(emails.map(e => e.target), ["sample-draft","sample-draft","sample-visit","sample-coach","sample-coach"])
  for (const {move, reason, result, video, target} of emails) {
    assert.equal(target === "sample-visit", result === "Withdrawn" && video === "Withdrawn")
    assert.doesNotMatch(move + " " + reason, /\b(?:sent|approved|delivered|scheduled|attached|updated the draft|a spot)\b/i)
    if (video === "By Monday" || video === "Check the wording") assert.match(reason, /Monday/)
    if (target === "sample-draft") assert.match(reason, /draft/)
  }
})

test("the reply preview is limited to three fixed fictional excerpts", () => {
  assert.deepEqual(replies.map(r => r.text), [
    "I ran 54.21 in the 400m. I can ask my team about the video.",
    "I ran 2:14.07 in the 800m at our meet on Saturday.",
    "My 800m time was 2:14.07. I don’t have a video yet. Can I send it next week?",
  ])
  for (const reply of replies) {
    assert(reply.text.includes(reply.distance.replace(" ", "")))
    assert.equal(reply.note === "Video note", reply.text.includes("video"))
  }
})

test("a missing clip is different from mentioning one, and a mention never confirms delivery", () => {
  const [race, video, both] = replies.map(r => replyExample(emails[0], r))
  assert.equal(race.title, "Double-check the race")
  assert.match(race.why, /800m.*400m/)
  assert.equal(video.title, "Check the race video request")
  assert.equal(both.title, "Both topics mentioned")
  for (const email of emails) for (const reply of replies) {
    const check = replyExample(email, reply)
    if (check?.highlight) {
      assert(check.check)
      assert(reply.text.includes(check.highlight))
    }
    if (check) assert.doesNotMatch(check.title + " " + check.why, /approved|sent|saved|ready|complete|attached|delivered|verified/i)
  }
})

test("Friday modifies the time and might also apply to the video", () => {
  assert.match(emails[0].message,/time by Friday and your race video/)
  assert.equal(emails[0].result,"By Friday")
  assert.equal(emails[0].video,"Deadline unclear")
  assert.match(emails[0].why,/which Friday.*video too/)
  assert.match(replyExample(emails[0],replies[2]).why,/clarify the deadline/)
})

test("withdrawn, reopened and conflicting requests change the review without changing a reply", () => {
  const prior = structuredClone({ emails, replies })
  const grid = emails.map(email => replies.map(reply => {
    const answer = replyExample(email, reply)
    return answer ? answer.check ?? answer.title : "hold"
  }))
  assert.deepEqual(grid, [
    ["result", "video", "Both topics mentioned"],
    ["result", "Topic mentioned", "video"],
    ["hold", "hold", "hold"],
    ["video", "video", "video"],
    ["hold", "hold", "hold"],
  ])
  assert.match(replyExample(emails[1], replies[1]).why, /Friday/)
  assert.match(replyExample(emails[3], replies[0]).why, /Monday/)
  assert.deepEqual({ emails, replies }, prior)
})

test("the same video note changes meaning when the coach withdraws it", () => {
  const [both,timeOnly] = emails
  const [wrong,time,note] = replies
  const removed = replyExample(timeOnly,note)
  assert.equal(removed.check, "video")
  assert.match(removed.title, /remove.*video/i)
  assert.match(removed.why, /time only/i)
  assert.equal(replyExample(timeOnly,time).check, null)
  assert.equal(replyExample(both,note).title, "Both topics mentioned")
  const twoIssues = replyExample(timeOnly,wrong)
  assert.equal(twoIssues.check, "result")
  assert.match(twoIssues.why, /800m.*400m/)
  assert.match(twoIssues.why, /video/)
})

test("when only video returns, never endorse a different event or assume next week means Monday", () => {
  const reopened = emails[3]
  const [wrong,time,note] = replies.map(reply => replyExample(reopened,reply))
  assert.equal(wrong.title, "Double-check the race")
  assert.match(wrong.why, /400m/)
  assert.match(wrong.why, /Monday/)
  assert.equal(time.title, "Check the race video request")
  assert.match(time.why, /Monday/)
  assert.match(note.why, /next week/i)
  assert.match(note.why, /Monday/)
  for (const review of [wrong,time,note]) assert.equal(review.check, "video")
})
