type TrackerEvent = Record<string, unknown> & { _event: string };

// 피드백에 쓸모없는 유닛: 라인 미니언·경험치 구슬, 리젠 구슬, 경로 차단벽, 사망 카메라 더미, 깃발 받침대.
const NOISE_UNIT = /Minion$|^RegenGlobe|PathingBlocker|^DeadUnitCameraTarget$|^LootBannerSconce$/;
// 유닛 태그로만 대상을 가리키는 이벤트 → 생성 시점의 유닛 타입으로 판별한다.
const UNIT_TAG_EVENTS = /SUnit(Born|Died|OwnerChange|Revived|TypeChange)Event$/;
// 유닛 순번 기반 좌표 묶음이라 단독으로는 해석 불가, 리젠 구슬 습득은 종료 집계(regenGlobes)로 충분.
const DROP_EVENTS = /SUnitPositionsEvent$/;
const DROP_STATS = new Set(["RegenGlobePickedUp"]);

const isHeroPlayer = (id: unknown) => typeof id === "number" && id >= 1 && id <= 10;

export function filterTrackerEvents(events: Iterable<TrackerEvent>): TrackerEvent[] {
  const dropped = new Set<string>();
  const kept: TrackerEvent[] = [];

  for (const event of events) {
    if (DROP_EVENTS.test(event._event)) continue;
    if (event._event.endsWith("SStatGameEvent") && DROP_STATS.has(String(event.m_eventName))) continue;

    if (UNIT_TAG_EVENTS.test(event._event)) {
      const tag = `${event.m_unitTagIndex}:${event.m_unitTagRecycle}`;
      if (event._event.endsWith("SUnitBornEvent")) {
        const type = String(event.m_unitTypeName);
        // 플레이어(1~10) 소유인데 영웅이 아닌 유닛 = 스킬 소환물(포탑, 토템 등).
        const summon = isHeroPlayer(event.m_controlPlayerId) && !type.startsWith("Hero");
        if (NOISE_UNIT.test(type) || summon) dropped.add(tag);
      }
      if (dropped.has(tag)) continue;
    }

    const { _bits, ...rest } = event;
    kept.push(rest as TrackerEvent);
  }
  return kept;
}
