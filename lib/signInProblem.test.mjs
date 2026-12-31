import test from "node:test";
import assert from "node:assert/strict";
import { signInProblem } from "./signInProblem.js";

test("nothing in, nothing out", () => {
  assert.equal(signInProblem(null), null);
  assert.equal(signInProblem(""), null);
  assert.equal(signInProblem("   "), null);
});

test("the rate limit says how many, and offers the sample", () => {
  const said = signInProblem("Email rate limit exceeded");
  assert.match(said, /two sign-in emails an hour/);
  assert.match(said, /sample submission/);
});

test("an address off the team is explained, not just refused", () => {
  assert.match(signInProblem("Email address not authorized"), /only email addresses on the Tarnfield team/);
});

test("a bad address asks for a correction", () => {
  assert.match(signInProblem("Unable to validate email address: invalid format"), /Check it and try again/);
});

test("our own callback codes keep their wording here", () => {
  assert.match(signInProblem("expired"), /expired, or it was already used/);
  assert.match(signInProblem("nocode"), /missing its code/);
  assert.match(signInProblem("noauth"), /not set up on this deployment/);
});

test("anything unrecognised still tells the visitor what to do", () => {
  const said = signInProblem("something nobody has seen before");
  assert.match(said, /Try again in a moment/);
  assert.match(said, /sample submission/);
});

test("no message blames the visitor or apologises", () => {
  const all = ["Email rate limit exceeded", "Email address not authorized", "expired", "nocode", "noauth", "boom"]
    .map(signInProblem);
  for (const said of all) assert.doesNotMatch(said, /sorry|oops|unfortunately|error|failed/i);
});

test("an SMTP refusal names the mail server, not the visitor", () => {
  for (const raw of ["Error sending magic link email", "unexpected_failure", "SMTP connect failed"]) {
    assert.match(signInProblem(raw), /mail server refused/);
  }
});
