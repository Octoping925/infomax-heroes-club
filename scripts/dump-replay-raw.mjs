// .StormReplay → raw JSON (header, details, attributes, tracker). 미니언 등 노이즈 이벤트는 제거한다.
// Usage: npm run dump:replay -- <replay.StormReplay> [out.json]
//        npm run dump:replay -- <폴더> [출력 폴더]   폴더 안의 모든 .StormReplay를 변환 (기본 출력: 같은 폴더)
// 뽑은 JSON은 /admin/match/feedback 의 "AI 프롬프트"(팀장·실명 명단 포함)와 함께 AI에 넘긴다.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseReplayBuffer } from "../domain/hots/replay/parser/parser";
import { createReplayArchive } from "../domain/hots/replay/validate-mpq";
import { filterTrackerEvents } from "./replay-raw-filter";

const utf8 = new TextDecoder("utf-8", { fatal: true });
const rawJsonName = (replayPath) => `${basename(replayPath, ".StormReplay")}.raw.json`;

const [input, output] = process.argv.slice(2);
if (!input) throw new Error("Usage: npm run dump:replay -- <replay.StormReplay | 폴더> [out.json | 출력 폴더]");

if (statSync(input).isDirectory()) {
  const replays = readdirSync(input)
    .filter((name) => name.endsWith(".StormReplay"))
    .sort();
  if (replays.length === 0) throw new Error(`${input}에 .StormReplay 파일이 없습니다.`);

  const outDir = output ?? input;
  let failed = 0;
  for (const name of replays) {
    // 한 판이 깨져도 나머지는 계속 변환한다.
    try {
      dumpReplay(join(input, name), join(outDir, rawJsonName(name)));
    } catch (err) {
      failed += 1;
      console.error(`${name}: ${err instanceof Error ? err.message : err}`);
    }
  }
  console.log(`${replays.length - failed}/${replays.length}개 변환 완료 → ${outDir}`);
  if (failed > 0) process.exitCode = 1;
} else {
  dumpReplay(input, output ?? rawJsonName(input));
}

function dumpReplay(replayPath, outPath) {
  const runtime = parseReplayBuffer(readFileSync(replayPath), createReplayArchive);
  if (!runtime.ok) throw new Error(`리플레이 파싱 실패: ${JSON.stringify(runtime.error)}`);

  const tracker = [...runtime.decodeTrackerEvents()];
  const raw = {
    header: runtime.header,
    details: runtime.decodeDetails(),
    attributes: runtime.decodeAttributesEvents(),
    tracker: filterTrackerEvents(tracker),
  };
  const json = JSON.stringify(raw, function (key, value) {
    const original = this[key];
    // 디코더는 문자열을 Buffer로 준다. utf8이면 문자열로, 아니면(캐시 해시 등) hex로 바꾼다.
    if (Buffer.isBuffer(original)) {
      try {
        return utf8.decode(original);
      } catch {
        return original.toString("hex");
      }
    }
    return typeof value === "bigint" ? value.toString() : value;
  });
  writeFileSync(outPath, json);
  console.log(`${outPath}: tracker ${tracker.length} → ${raw.tracker.length} events, ${json.length} bytes`);
}
