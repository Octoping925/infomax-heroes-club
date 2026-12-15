// .StormReplay → raw JSON (header, details, attributes, tracker). 미니언 등 노이즈 이벤트는 제거한다.
// Usage: npm run dump:replay -- <replay.StormReplay> [out.json]
// 뽑은 JSON은 /admin/match/feedback 의 "AI 프롬프트"(팀장·실명 명단 포함) 뒤에 붙여 AI에 넘긴다.
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { parseReplayBuffer } from "../domain/hots/replay/parser/parser";
import { createReplayArchive } from "../domain/hots/replay/validate-mpq";
import { filterTrackerEvents } from "./replay-raw-filter";

const [input, output = `${basename(input ?? "", ".StormReplay")}.raw.json`] = process.argv.slice(2);
if (!input) throw new Error("Usage: npm run dump:replay -- <replay.StormReplay> [out.json]");

const runtime = parseReplayBuffer(readFileSync(input), createReplayArchive);
if (!runtime.ok) throw new Error(`리플레이 파싱 실패: ${JSON.stringify(runtime.error)}`);

const tracker = [...runtime.decodeTrackerEvents()];
const raw = {
  header: runtime.header,
  details: runtime.decodeDetails(),
  attributes: runtime.decodeAttributesEvents(),
  tracker: filterTrackerEvents(tracker),
};
// 디코더는 문자열을 Buffer로 준다. utf8이면 문자열로, 아니면(캐시 해시 등) hex로 바꾼다.
const utf8 = new TextDecoder("utf-8", { fatal: true });
const json = JSON.stringify(raw, function (key, value) {
  const original = this[key];
  if (Buffer.isBuffer(original)) {
    try {
      return utf8.decode(original);
    } catch {
      return original.toString("hex");
    }
  }
  return typeof value === "bigint" ? value.toString() : value;
});
writeFileSync(output, json);
console.log(`${output}: tracker ${tracker.length} → ${raw.tracker.length} events, ${json.length} bytes`);
