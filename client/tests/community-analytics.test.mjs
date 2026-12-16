import test from "node:test"
import assert from "node:assert/strict"
import { communityBreakdown, normalizeCommunity } from "../src/lib/communityAnalytics.mjs"

test("normalizes only explicit community responses, never infers identity", () => {
    for (const [raw, expected] of [["YES", "Yes"], [" no ", "No"], ["Prefer not to say", "Prefer not to say"], [null, "Not recorded"], ["", "Not recorded"], ["Non-binary", "Not recorded"], ["Female", "Not recorded"], ["LGBTQIA+", "Not recorded"]]) {
        assert.equal(normalizeCommunity(raw), expected)
    }
})
test("all four groups appear with exact additive counts", () => {
    const rows = [{community: "yes", total: "2"}, {community: "Yes", total: 1}, {community: "No", total: 3}, {community: "Prefer not to say", total: 1}, {community: null, total: 2}]
    assert.deepEqual(communityBreakdown(rows).map(row => row.total), [3,3,1,2])
    assert.equal(communityBreakdown(rows).reduce((sum,row) => sum+row.total,0), 9)
})
test("empty and invalid data remain zero; negative counts are ignored", () => {
    assert.deepEqual(communityBreakdown([]).map(row => row.total), [0,0,0,0])
    assert.deepEqual(communityBreakdown([{community:"Yes",total:-1},{community:"No",total:"unknown"}]).map(row => row.total), [0,0,0,0])
})
