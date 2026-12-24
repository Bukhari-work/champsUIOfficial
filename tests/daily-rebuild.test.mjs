import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getEventStatus } from "../src/lib/eventDates.ts";
import { handleRebuild } from "../src/server/rebuild.ts";

const settings = { secret: "test-secret", hookUrl: "https://hook.invalid/x" };
const request = (token) =>
  new Request("https://www.champs-ui.org/api/rebuild", {
    headers: token ? { authorization: token } : {},
  });
const hook = (result) => {
  const calls = [];
  const send = async (url, options) => {
    calls.push([url, options.method]);
    if (result instanceof Error) throw result;
    return new Response(null, { status: result });
  };
  return { calls, send };
};

test("only the scheduler's secret can start a rebuild", async () => {
  for (const [token, config] of [
    [undefined, settings],
    ["Bearer wrong", settings],
    ["test-secret", settings],
    ["Bearer undefined", { ...settings, secret: undefined }],
    ["Bearer ", { ...settings, secret: "" }],
  ]) {
    const { calls, send } = hook(201);
    const response = await handleRebuild(request(token), config, send);
    assert.equal(response.status, 401);
    assert.equal(calls.length, 0);
  }
});

test("a valid call posts to the deploy hook once", async () => {
  const { calls, send } = hook(201);
  const response = await handleRebuild(
    request("Bearer test-secret"),
    settings,
    send,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [[settings.hookUrl, "POST"]]);
});

test("failures are reported without revealing the hook", async () => {
  for (const result of [500, new Error(settings.hookUrl)]) {
    const response = await handleRebuild(
      request("Bearer test-secret"),
      settings,
      hook(result).send,
    );
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /hook\.invalid/);
  }
  const missing = { ...settings, hookUrl: undefined };
  const response = await handleRebuild(request("Bearer test-secret"), missing);
  assert.equal(response.status, 503);
});

test("the schedule runs after midnight in Jakarta, once an event has ended", () => {
  const { crons } = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
  );
  assert.equal(crons.length, 1);
  assert.equal(crons[0].path, "/api/rebuild");
  const [minute, hour, ...rest] = crons[0].schedule.split(" ");
  assert.deepEqual(rest, ["*", "*", "*"]);
  const event = {
    period: "2027-03",
    startDate: "2027-03-18",
    endDate: "2027-03-19",
    status: "scheduled",
  };
  const run = Date.UTC(2027, 2, 19, Number(hour), Number(minute));
  assert.equal(getEventStatus(event, new Date(run - 1)), "upcoming");
  assert.equal(getEventStatus(event, new Date(run)), "past");
});
