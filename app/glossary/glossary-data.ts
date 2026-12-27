import type { GameMap, Hero } from "@/domain/hots/models";

export type GlossaryTag = "기본" | "역할" | "전투" | "운영" | "맵" | "캠프" | "오브젝트" | "콜";

export type GlossaryLevel = "essential" | "common" | "advanced";

export type GlossaryPhase = "밴픽" | "라인전" | "오브젝트 전" | "한타" | "후반·마무리";

export interface GlossaryEntry {
  readonly id: string;
  readonly term: string;
  readonly aliases: readonly string[];
  readonly description: string;
  readonly details?: string;
  readonly tags: readonly GlossaryTag[];
  readonly level: GlossaryLevel;
  readonly phase: GlossaryPhase;
  readonly exampleCalls?: readonly string[];
  /** 롤 유저가 익숙한 검색어·대응 개념 */
  readonly lolEquivalents?: readonly string[];
  /** 롤 습관대로 플레이하면 실수하기 쉬운 핵심 차이 */
  readonly lolTrap?: string;
  readonly relatedIds?: readonly string[];
  readonly relatedHeroes?: readonly Hero[];
  readonly relatedMaps?: readonly GameMap[];
}

export interface GlossaryComparisonColumn {
  readonly label: string;
  readonly entryId?: string;
  readonly badge?: string;
}

export interface GlossaryComparisonRow {
  readonly criterion: string;
  readonly values: readonly string[];
}

export interface GlossaryComparison {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly columns: readonly GlossaryComparisonColumn[];
  readonly rows: readonly GlossaryComparisonRow[];
  readonly takeaway: string;
  readonly relatedEntryIds: readonly string[];
  readonly relatedTipIds?: readonly string[];
  readonly relatedHeroes?: readonly Hero[];
  readonly relatedMaps?: readonly GameMap[];
}

export const GLOSSARY_TAGS: readonly GlossaryTag[] = [
  "기본",
  "역할",
  "전투",
  "운영",
  "맵",
  "캠프",
  "오브젝트",
  "콜",
] as const;

export const GLOSSARY_PHASES: readonly GlossaryPhase[] = [
  "밴픽",
  "라인전",
  "오브젝트 전",
  "한타",
  "후반·마무리",
] as const;

export const GLOSSARY_PHASE_DESCRIPTIONS: Readonly<Record<GlossaryPhase, string>> = {
  밴픽: "조합을 맞추고 상대 주력 픽을 견제하는 단계",
  라인전: "초반 경험치 수급, 라인 관리, 로테이션과 갱킹",
  "오브젝트 전": "캠프 타이밍, 정비, 맵 이벤트 준비와 교전 판단",
  한타: "이니시, 점사, 지키기, CC와 판정 싸움",
  후반·마무리: "16~20레벨 특성 구간, 우두머리, 건물 전환과 핵각",
};

export const GLOSSARY_LEVEL_LABELS: Readonly<Record<GlossaryLevel, string>> = {
  essential: "첫 내전 필수",
  common: "자주 씀",
  advanced: "심화",
};

export const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  // ============================================
  // 첫 내전 필수 12선 (essential)
  // ============================================
  {
    id: "soak",
    term: "경험치 먹기 (소크 · 라닦)",
    aliases: ["소크", "라닦", "라인 닦기", "경험치", "경치"],
    description: "돌격병(미니언)을 정리하거나 떨어지는 경험치 구슬을 주워 팀 레벨을 올리는 기본 행동.",
    details: "히오스는 팀 전체가 레벨을 공유하며, 초중반엔 킬 1개보다 돌격병 1~2웨이브 경험치가 훨씬 크다.",
    tags: ["기본", "운영"],
    level: "essential",
    phase: "라인전",
    exampleCalls: ["소냐 탑 라닦하고 저희 넷이 봇 가죠", "미드 경험치 새고 있어요"],
    lolEquivalents: ["CS", "막타", "파밍"],
    lolTrap: "롤처럼 막타를 다 칠 필요는 없지만, 라인을 비워 경험치가 새면 나 혼자가 아니라 팀 5명 전체가 뒤처진다.",
    relatedIds: ["double_soak", "xp_globe", "lane-clear", "talent_gap"],
    relatedHeroes: ["Sonya", "Blaze", "Dehaka", "Xul"],
  },
  {
    id: "talent_gap",
    term: "특성차",
    aliases: ["특차", "특성 밀림", "레벨차", "궁차이"],
    description:
      "상대와 특성 구간(4·7·10·13·16·20레벨)이 벌어진 상태. 특히 9 vs 10, 15 vs 16, 19 vs 20엔 싸움을 피한다.",
    details: "단순 1레벨 차이보다 새 특성이 열렸는지 여부가 전투력 격차를 크게 만든다.",
    tags: ["기본", "콜", "운영"],
    level: "essential",
    phase: "오브젝트 전",
    exampleCalls: ["9대10 특성차야, 싸우지 말고 빼자", "16 먼저 찍었어 지금 걸어!"],
    lolEquivalents: ["코어템 차이", "6렙 차이", "궁극기 차이"],
    lolTrap:
      "롤에서는 킬이 앞서면 싸워볼 만하지만, 히오스에서는 킬이 많아도 팀 특성 구간이 밀리면 한타가 일방적으로 터진다.",
    relatedIds: ["soak", "give", "retreat", "ult_ready"],
  },
  {
    id: "give",
    term: "줄건줘",
    aliases: ["버려", "손절", "넘겨", "옵젝 포기"],
    description:
      "특성차나 4대5 등 불리한 상황에서 오브젝트를 무리하게 막지 말고 내어준 뒤, 반대편 라인·캠프로 이득을 챙기는 판단.",
    details: "특히 저주받은 골짜기 1·2번째 공물처럼 당장 저주가 걸리지 않는 초반 오브젝트에서 자주 나온다.",
    tags: ["운영", "콜", "오브젝트"],
    level: "essential",
    phase: "오브젝트 전",
    exampleCalls: ["9대10이라 이번 공물은 줄건줘", "신단 주고 탑 요새 밀자"],
    lolEquivalents: ["용 포기", "바론 포기", "오브젝트 교환"],
    lolTrap:
      "롤의 드래곤·바론처럼 모든 오브젝트에 목숨 걸면 줄초상으로 게임이 끝난다. 초반 오브젝트는 과감히 넘기는 게 정석인 경우가 많다.",
    relatedIds: ["trade", "contest", "talent_gap", "retreat"],
    relatedMaps: ["CursedHollow", "BattlefieldOfEternity"],
  },
  {
    id: "reset",
    term: "리셋 (정비 · 귀환)",
    aliases: ["정비", "복귀", "리콜", "집", "우물 정비"],
    description: "체력·마나·스킬 쿨을 채우기 위해 우물을 마시거나 귀환(B)했다가 다시 합류하는 행동.",
    details: "오브젝트 알림이 뜬 뒤 집을 가면 이미 늦다. 시작 20~30초 전에 미리 정비하고 모이는 습관이 중요하다.",
    tags: ["기본", "운영", "콜"],
    level: "essential",
    phase: "오브젝트 전",
    exampleCalls: ["마나 없어서 리셋 한 번 할게요", "정비하고 바로 옵젝 모여요"],
    lolEquivalents: ["귀환", "집 타이밍", "턴 쓰기"],
    lolTrap:
      "롤과 달리 상점이 없어 집 가도 아이템이 안 나온다. 탈것(Z)으로 복귀가 빠르니 오브젝트 직전엔 미련 없이 미리 정비하자.",
    relatedIds: ["fountain", "objective", "timing", "retreat"],
  },
  {
    id: "objective",
    term: "오브젝트 (옵젝)",
    aliases: ["옵젝", "오브", "이벤트", "전장 목표"],
    description:
      "전장마다 주기적으로 열리는 핵심 이벤트(공물·신단·불멸자·제단·사원 등). 차지하면 건물 철거나 강력한 보상을 얻는다.",
    details:
      "초반엔 특성차가 나면 줄건줘 판단도 가능하지만, 16~20레벨 후반 오브젝트는 그대로 성채·핵으로 이어져 합류가 필수다.",
    tags: ["기본", "오브젝트", "맵", "운영"],
    level: "essential",
    phase: "오브젝트 전",
    exampleCalls: ["옵젝 30초 전, 미리 정비하자", "이번 옵젝은 꼭 먹어야 돼"],
    lolEquivalents: ["드래곤", "바론", "전령", "유충"],
    lolTrap:
      "맵마다 오브젝트 규칙과 승리 조건이 완전히 다르다. 로딩 화면에서 이번 맵 오브젝트가 무엇인지 5초만 확인하고 들어가자.",
    relatedIds: ["give", "contest", "shrine", "turn_in", "camp"],
    relatedMaps: ["CursedHollow", "InfernalShrines", "BattlefieldOfEternity", "SkyTemple"],
  },
  {
    id: "initiate",
    term: "이니시",
    aliases: ["이니시에이팅", "걸다", "물다", "선진입"],
    description: "전투를 먼저 여는 행위. 보통 메인 탱커가 CC기나 진입기로 적 핵심 대상을 묶으며 시작한다.",
    details: "팀원이 뒤에 붙어 호응할 수 있는 거리인지 확인하고 걸어야 혼자 녹지 않는다.",
    tags: ["전투", "역할", "콜"],
    level: "essential",
    phase: "한타",
    exampleCalls: ["소(정타족)가 이니시 걸면 바로 들어감", "상대 힐러 안 보여, 지금 걸어!"],
    lolEquivalents: ["이니시", "선진입", "각 보기"],
    relatedIds: ["cc", "focusing", "peel", "front_backline"],
    relatedHeroes: ["ETC", "Muradin", "Diablo", "Anubarak"],
  },
  {
    id: "focusing",
    term: "포커싱 (점사)",
    aliases: ["점사", "일점사", "타겟팅", "녹이기"],
    description: "팀원 여러 명이 하나의 적을 동시에 집중 공격해 빠르게 처치하는 것.",
    details:
      "히오스는 힐량이 매우 높아 딜이 분산되면 아무도 안 죽는다. 힐러가 못 버틸 만큼 한 명에게 화력을 모아야 한다.",
    tags: ["전투", "콜"],
    level: "essential",
    phase: "한타",
    exampleCalls: ["모랄레스 점사!", "앞에 나온 무라딘부터 같이 녹여"],
    lolEquivalents: ["포커싱", "점사"],
    lolTrap:
      "롤 감각으로 '탱커 말고 원딜 때려야지' 하고 앞으로 걸어가면 먼저 잘린다. 안전한 거리에서 아군 CC에 맞은 앞라인부터 같이 녹이는 게 정석.",
    relatedIds: ["initiate", "front_backline", "cc", "low_hp"],
    relatedHeroes: ["Tychus", "Greymane", "Valla"],
  },
  {
    id: "peel",
    term: "필 (지키기)",
    aliases: ["필링", "지키기", "떼어내기", "케어"],
    description: "아군 딜러나 힐러에게 달라붙은 적 브루저·암살자를 CC기나 몸으로 떼어내 아군을 보호하는 플레이.",
    details: "탱커는 적을 무는 것(이니시)만큼이나 우리 뒷라인을 지키는 필링 비중이 크다.",
    tags: ["전투", "역할"],
    level: "essential",
    phase: "한타",
    exampleCalls: ["일리단 붙어요 필 좀!", "들어오는 겐지 받아치고 필해줄게"],
    lolEquivalents: ["필링", "원딜 지키기", "받아치기"],
    relatedIds: ["initiate", "front_backline", "save", "body_block"],
    relatedHeroes: ["Johanna", "ETC", "Uther", "Blaze"],
  },
  {
    id: "contest",
    term: "비비기 (컨테스트)",
    aliases: ["컨테스트", "버티기", "지연", "점령 방해"],
    description: "거점·신단·캠프 점령이 넘어가지 않도록 몸을 넣거나 스킬을 던져 적의 점령을 끊고 시간을 끄는 행위.",
    details:
      "아군이 합류할 2~3초를 버는 용도로는 좋지만, 이미 진 싸움에 혼자 들어가 비비다 죽으면 다음 수비까지 무너진다.",
    tags: ["전투", "오브젝트", "콜"],
    level: "essential",
    phase: "한타",
    exampleCalls: ["아군 3초 뒤 도착, 잠깐만 비벼!", "이미 4대5야 비비지 말고 빠져"],
    lolEquivalents: ["시간 끌기", "핑퐁"],
    relatedIds: ["give", "shrine", "channeling", "retreat"],
    relatedMaps: ["VolskayaFoundry", "BraxisHoldout", "DragonShire"],
  },
  {
    id: "camp",
    term: "캠프 (용병)",
    aliases: ["용병", "용병캠프", "캠"],
    description:
      "맵 곳곳의 중립 용병을 처치한 뒤 바닥 점령 원을 밟아 아군 편으로 만드는 시스템. 점령된 용병은 해당 라인을 자동으로 민다.",
    details: "오브젝트가 열리기 직전에 반대편 라인 캠프를 밀어 넣으면 상대에게 수비와 합류 중 하나를 강요할 수 있다.",
    tags: ["기본", "캠프", "운영"],
    level: "essential",
    phase: "오브젝트 전",
    exampleCalls: ["옵젝 20초 전, 캠프 먹고 합류하자", "점령 원 끝까지 밟고 가!"],
    lolEquivalents: ["정글 캠프", "전령", "정글링"],
    lolTrap:
      "히오스엔 전담 정글러가 없다. 가까운 팀원이 타이밍 맞춰 같이 잡고, 처치 후 바닥의 점령 원을 끝까지 밟아야 아군 편이 된다.",
    relatedIds: ["siege_camp", "bruiser_camp", "boss", "camp_slave", "timing"],
  },
  {
    id: "mia",
    term: "미아 (ㅁㅇ)",
    aliases: ["ㅁㅇ", "미싱", "missing", "안 보임"],
    description:
      "Missing In Action. 내 라인에 있던 적이 시야에서 사라져 다른 라인 갱킹이나 캠프·우두머리 시도가 의심된다는 콜.",
    tags: ["기본", "콜"],
    level: "essential",
    phase: "라인전",
    exampleCalls: ["미드 미아, 탑 조심하세요", "상대 넷 다 안 보여요 우두 체크"],
    lolEquivalents: ["미아", "미아핑", "로밍 조심"],
    relatedIds: ["gank", "vision", "rotation", "face_check"],
  },
  {
    id: "retreat",
    term: "빼기 (후퇴)",
    aliases: ["빼", "후퇴", "빠져", "손절하고 빼"],
    description: "불리한 교전이나 이득을 다 챙긴 추격을 멈추고 팀 전체가 동시에 뒤로 물러나는 콜.",
    details:
      "한 명만 늦게 빠져도 잘리면서 연쇄 데스(줄초상)로 이어진다. 후퇴 핑이 찍히면 하던 딜을 멈추고 같이 빠지는 게 핵심.",
    tags: ["전투", "콜"],
    level: "essential",
    phase: "한타",
    exampleCalls: ["요새만 깨고 바로 빼자!", "궁 빠졌어 일단 빼!"],
    lolEquivalents: ["빼기", "후퇴핑", "턴 종료"],
    relatedIds: ["give", "throw", "chain_death", "reset"],
  },

  // ============================================
  // 밴픽 (Draft)
  // ============================================
  {
    id: "target_ban",
    term: "저격밴",
    aliases: ["인물밴", "시그니처 밴", "원챔 밴"],
    description: "글로벌 메타 티어가 아니라, 상대 팀 특정 멤버가 특히 잘 다루는 주력 영웅을 겨냥해 밴하는 전략.",
    details: "동호회 내전에서는 메타 영웅보다 손에 익은 주력 픽의 파괴력이 커서 저격밴의 효율이 매우 높다.",
    tags: ["운영", "콜"],
    level: "common",
    phase: "밴픽",
    exampleCalls: ["OO님 알라라크 저격밴 먼저 자르죠", "저격밴 당했네 다른 픽 꺼내야겠다"],
    lolEquivalents: ["저격밴", "원챔 저격"],
    relatedIds: ["first_last_pick"],
  },
  {
    id: "first_last_pick",
    term: "선픽 · 막픽",
    aliases: ["선픽", "막픽", "후픽", "카운터픽"],
    description: "밴픽 초반에 먼저 고르는 '선픽'과, 상대 조합을 다 보고 마지막에 빈틈을 찌르는 '막픽'.",
    details:
      "선픽은 카운터가 적고 조합에 두루 어울리는 무난한 영웅을 뽑고, 막픽은 상대 조합에 CC·실명·체력비례딜 등이 부족한 구멍을 찌를 때 강하다.",
    tags: ["역할", "운영"],
    level: "common",
    phase: "밴픽",
    exampleCalls: ["요한나 선픽으로 무난하게 가죠", "상대 CC 적으니 막픽 일리단 각이다"],
    lolEquivalents: ["선픽", "후픽", "막픽", "카운터픽"],
    relatedIds: ["target_ban", "camp_slave"],
    relatedHeroes: ["Johanna", "Illidan", "Tychus"],
  },

  // ============================================
  // 라인전 (Laning)
  // ============================================
  {
    id: "double_soak",
    term: "두 라인 닦기 (더블 소크)",
    aliases: ["더블 소크", "더블소크", "투라인", "이중 라닦"],
    description:
      "라클이 빠른 투사나 딜러 1명이 인접한 두 라인(예: 탑-미드)을 오가며 두 라인의 경험치를 혼자 다 챙기는 운영.",
    details:
      "한 명이 두 라인을 책임지면 나머지 4명이 한 라인에 뭉쳐 압박·갱킹·캠프를 자유롭게 돌 수 있어 3라인 전장의 핵심 전략이다.",
    tags: ["운영", "역할"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["레오릭이 탑미드 더블 소크할게요, 넷이 봇 밀어주세요"],
    lolEquivalents: ["사이드 관리", "더블 파밍"],
    relatedIds: ["soak", "solo-lane", "lane-clear", "rotation"],
    relatedHeroes: ["Leoric", "Xul", "Blaze", "Malthael", "Sonya"],
  },
  {
    id: "lane-clear",
    term: "라인 클리어 (라클)",
    aliases: ["라클", "라인정리", "웨이브클리어"],
    description: "돌격병 웨이브를 스킬이나 평타로 빠르게 정리하는 능력 또는 행동.",
    details:
      "라클이 빠른 조합은 먼저 라인을 밀고 시야 밖으로 사라져 상대보다 한 발 앞서 로테이션·캠프 주도권을 잡는다.",
    tags: ["기본", "운영"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["우리 라클이 밀려서 캘타스 하나 챙기자", "라인 정리하고 바로 합류할게"],
    lolEquivalents: ["라인 클리어", "라클", "웨이브 정리"],
    relatedIds: ["soak", "wave", "double_soak", "rotation"],
    relatedHeroes: ["Kaelthas", "Jaina", "Tassadar", "Xul"],
  },
  {
    id: "wave",
    term: "웨이브 (돌격병)",
    aliases: ["미니언웨이브", "라인웨이브", "돌격병", "미니언"],
    description: "30초마다 양 팀 본진에서 동시에 생성되어 대칭으로 걸어오는 돌격병 무리(전사 3 + 마법사 1 + 궁수 3).",
    details:
      "가운데 마법사 돌격병을 처치하면 재생의 구슬이 떨어진다. 양 팀 웨이브는 대칭 이동하므로 아군 웨이브 위치로 적 웨이브 위치를 알 수 있다.",
    tags: ["기본"],
    level: "common",
    phase: "라인전",
    lolEquivalents: ["미니언", "웨이브", "대포 라인"],
    relatedIds: ["soak", "xp_globe", "regen_globe", "catapult"],
  },
  {
    id: "xp_globe",
    term: "경험치 구슬",
    aliases: ["경치 구슬", "경험치 오브"],
    description:
      "돌격병이 죽을 때 바닥에 떨어지는 보라색 구슬. 일정 거리 안으로 다가가면 자동으로 끌려오며 팀 경험치가 오른다.",
    details:
      "부쉬 안에 숨어 있으면 구슬이 끌려오지 않는다. 다만 돌격병 막타를 직접 처치하면 구슬을 주우러 가지 않아도 즉시 경험치를 획득한다.",
    tags: ["기본", "운영"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["부쉬에서 살짝 나와서 경험치 구슬 챙겨야 해"],
    lolEquivalents: ["경험치 범위", "CS 경험치"],
    lolTrap:
      "롤처럼 부쉬 안에 가만히 숨어만 있으면 경험치 구슬이 안 들어온다. 잠깐 나와서 줍거나 원거리 스킬로 막타를 쳐야 한다.",
    relatedIds: ["soak", "regen_globe", "wave", "freezing"],
  },
  {
    id: "regen_globe",
    term: "재생의 구슬",
    aliases: ["회복 구슬", "구슬", "힐 구슬"],
    description: "마법사 돌격병을 처치하면 떨어지는 초록색 구슬. 먹으면 주변 아군 전체의 체력과 마나를 회복시켜 준다.",
    details:
      "드랍 후 몇 초가 지나면 중립(보라/초록 점멸)으로 바뀌어 적도 먹을 수 있게 된다. 대치 중 너무 먼 곳에서 웨이브를 지우면 상대에게 구슬을 헌납할 수 있다.",
    tags: ["기본", "운영"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["구슬 같이 먹고 가요", "구슬 퀘스트 쌓는 중"],
    lolEquivalents: ["꿀열매", "라인 유지력"],
    relatedIds: ["xp_globe", "wave", "freezing"],
  },
  {
    id: "solo-lane",
    term: "솔라인",
    aliases: ["솔로라인", "솔", "사이드"],
    description: "본대와 떨어져 혼자 사이드 라인을 서며 경험치 수급, 라인전, 맞합류를 책임지는 역할.",
    details:
      "1대1 솔킬 욕심보다 죽지 않고 웨이브를 꼬박꼬박 먹는 것이 훨씬 중요하다. 16레벨 이후 솔라인이 끊기면 역전패로 직결된다.",
    tags: ["역할", "운영"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["제가 탑 솔라인 설게요", "솔라인 먼저 밀고 합류 중"],
    lolEquivalents: ["탑 라이너", "사이드 라이너"],
    lolTrap:
      "롤 탑처럼 솔킬 각만 보다가 웨이브 흘리거나 갱에 죽으면 팀 레벨이 밀린다. 안 죽고 경험치 챙긴 뒤 먼저 합류하는 쪽이 이긴다.",
    relatedIds: ["bruiser", "double_soak", "soak", "freezing"],
    relatedHeroes: ["Sonya", "Leoric", "Blaze", "Dehaka", "Imperius"],
  },
  {
    id: "bruiser",
    term: "브루저 (투사 포지션)",
    aliases: ["투사", "오프탱", "오프레이너"],
    description: "솔라인·두 라인 닦기·캠프 처리·한타 옆각 진입을 모두 소화하는 전사 포지션.",
    details: "메인 탱커와 함께 앞라인을 보강하거나, 한타 때 상대 뒷라인 딜러를 압박하는 역할을 맡는다.",
    tags: ["역할", "전투", "운영"],
    level: "common",
    phase: "라인전",
    lolEquivalents: ["브루저", "탑 전사"],
    relatedIds: ["solo-lane", "double_soak", "front_backline"],
    relatedHeroes: ["Sonya", "Blaze", "Dehaka", "Hogger", "Imperius"],
  },
  {
    id: "camp_slave",
    term: "캠닦개",
    aliases: ["캠프 담당", "솔캠", "캠프 전담"],
    description: "조합 안에서 공성·투사 용병 캠프를 빠르고 안정적으로 도는 역할을 맡은 영웅(주로 메인 딜러나 투사).",
    details:
      "딜러진이 모두 캠프가 느리거나 퀘스트 스택에만 매달리면 캠프 타이밍이 계속 밀린다. 조합에 캠닦개 1명이 있으면 운영이 훨씬 편해진다.",
    tags: ["역할", "캠프", "운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["우리 캠닦개가 없네, 그레이메인이나 소냐 하나 뽑자"],
    lolEquivalents: ["정글러", "오브젝트 딜러"],
    relatedIds: ["camp", "siege_camp", "bruiser_camp", "first_last_pick"],
    relatedHeroes: ["Greymane", "Sonya", "Hogger", "Illidan", "Sylvanas"],
  },
  {
    id: "gank",
    term: "갱 (갱킹)",
    aliases: ["갱킹", "찌르기", "로밍"],
    description: "시야 밖 부쉬에 숨어 있다가(또는 로테이션으로 합류해) 수적 우위로 상대를 끊어먹는 플레이.",
    tags: ["전투", "운영"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["탑 갱 한 번 볼게요", "미드 웨이브 밀고 봇 갱각"],
    lolEquivalents: ["갱킹", "로밍"],
    relatedIds: ["mia", "vision", "rotation", "face_check"],
    relatedHeroes: ["Diablo", "Kerrigan", "Zeratul", "Valeera"],
  },
  {
    id: "rotation",
    term: "로테이션 (로테)",
    aliases: ["로테", "돌기", "합류", "라인 순환"],
    description:
      "본대 인원이 탈것(Z)을 타고 뭉쳐 다니며 인접한 라인의 웨이브를 번갈아 정리하고 갱킹·캠프를 이어가는 운영.",
    details:
      "탈것 덕분에 이동이 빠르므로, 웨이브를 빨리 밀고 먼저 움직이는 팀이 수적 우위와 부쉬 매복 각을 계속 잡는다.",
    tags: ["운영", "콜"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["탑 미드 로테 돌자", "적 로테 빠르다, 부쉬 조심"],
    lolEquivalents: ["로밍", "운영 회전"],
    relatedIds: ["lane-clear", "double_soak", "gank", "macro"],
    relatedMaps: ["TombOfTheSpiderQueen", "DragonShire"],
  },
  {
    id: "freezing",
    term: "프리징 (라인 얼리기)",
    aliases: ["라인 얼리기", "디나이", "라인 당기기"],
    description:
      "적 돌격병을 일부러 빨리 밀지 않고 아군 포탑 앞에 묶어 두어, 상대가 경험치를 먹으러 앞으로 나오게 강요하는 기술.",
    details: "강한 솔라인 영웅이 상대를 디나이하거나 아군 갱킹 각을 만들 때 유용하다.",
    tags: ["운영"],
    level: "advanced",
    phase: "라인전",
    exampleCalls: ["탑 프리징 중이라 상대 못 먹어요", "이제 프리징 풀고 밀고 합류할게"],
    lolEquivalents: ["프리징", "라인 관리", "디나이"],
    relatedIds: ["soak", "xp_globe", "solo-lane", "gank"],
  },
  {
    id: "vision",
    term: "시야 확보 (부쉬 체크)",
    aliases: ["시야", "시야확보", "부쉬 체크", "체크"],
    description: "적이 매복할 수 있는 부쉬나 좁은 길목의 적 위치를 스킬·소환수·탱커 선진입으로 확인하는 행동.",
    details: "감시탑 점령, 자투리 벽 파괴(벽에도 시야가 있음), 원거리 스킬로 부쉬 찔러보기가 기본이다.",
    tags: ["기본", "운영", "콜"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["시야 없어요, 탱커 먼저 체크!", "부쉬에 스킬 한 번 쏴봐"],
    lolEquivalents: ["와드", "시야 장악", "렌즈"],
    lolTrap: "히오스에는 와드 아이템이 없다. 딜러·힐러가 시야 없는 부쉬에 먼저 들어가면 그대로 5인 매복에 삭제된다.",
    relatedIds: ["face_check", "mia", "wall", "front_backline"],
    relatedHeroes: ["Hanzo", "Tassadar", "Lunara", "Rexxar"],
  },
  {
    id: "face_check",
    term: "페이스 체크",
    aliases: ["몸니시", "얼굴 확인", "몸체크"],
    description: "시야가 없는 부쉬나 길목을 스킬로 확인하지 않고 영웅 몸으로 직접 들어가 확인하는 위험한 행동.",
    details: "불가피하게 몸으로 확인해야 할 때는 반드시 체력과 생존기가 있는 탱커가 맡는다.",
    tags: ["전투", "운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["딜러가 페이스 체크 하다 잘렸어", "부쉬는 탱커가 체크할게요"],
    lolEquivalents: ["페이스 체크", "부쉬 체크"],
    relatedIds: ["vision", "front_backline", "gank"],
  },

  // ============================================
  // 오브젝트 전 · 캠프 · 맵 구조물
  // ============================================
  {
    id: "timing",
    term: "타이밍",
    aliases: ["타이밍창", "윈도우", "각"],
    description: "상대가 약한 순간(특성차·궁 쿨·인원 부재·캠프 수비 분산)이나 우리가 강한 순간을 골라 움직이는 것.",
    tags: ["운영", "콜"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["상대 궁 없는 타이밍에 밀자", "캠프 타이밍 딱 맞았다"],
    lolEquivalents: ["타이밍", "턴", "파워 스파이크"],
    relatedIds: ["camp", "talent_gap", "ult_ready", "macro"],
  },
  {
    id: "siege_camp",
    term: "공성 캠프 (공캠)",
    aliases: ["공캠", "공성", "식인종", "거인"],
    description: "원거리에서 돌을 던져 포탑·요새를 깎는 2인조 용병 캠프. 포탑 사거리 밖에서 건물을 때려 철거력이 좋다.",
    details: "체력이 낮아 1~2명이 빠르게 먹을 수 있으며, 오브젝트 직전 반대편 라인에 굴려 넣으면 효율이 극대화된다.",
    tags: ["캠프", "운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["공캠 먹고 합류함", "바텀 공캠 굴러간다 수비 한 명"],
    lolEquivalents: ["전령", "공성 미니언"],
    relatedIds: ["camp", "bruiser_camp", "timing", "push"],
  },
  {
    id: "bruiser_camp",
    term: "투사 캠프",
    aliases: ["투사캠", "기사", "기사 캠프", "영매 캠프"],
    description:
      "근접 전사 3명과 마법사 1명(또는 영매+사냥개)으로 구성된 4인조 용병 캠프. 라인 푸시력과 유지력이 강하다.",
    details:
      "마법사 유닛은 주변 아군에게 기술 방어력 20을 주며, 몰락자 영매 캠프는 점령할 때 사냥개부터·막을 때 영매부터 잡는 게 유리하다.",
    tags: ["캠프", "운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["탑 투사 굴리고 옵젝 가자", "투사 같이 먹어줘요"],
    relatedIds: ["camp", "siege_camp", "armor", "macro"],
    relatedMaps: ["BattlefieldOfEternity", "InfernalShrines", "SkyTemple"],
  },
  {
    id: "samurai_camp",
    term: "겐지캠 (사무라이)",
    aliases: ["사무라이", "검객", "하나무라 캠프"],
    description: "하나무라 사원 맵에 있는 사무라이 용병 캠프. 생김새가 겐지와 비슷해 이렇게 부른다.",
    details:
      "하나무라 사원은 화물(오브젝트)보다 겐지캠과 정찰 캠프의 경험치·푸시 비중이 매우 커서 쿨마다 챙기는 게 핵심이다.",
    tags: ["캠프", "맵", "운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["적 겐지캠 먹음, 빨리 막자", "화물 전에 우리 겐지캠부터"],
    relatedIds: ["camp", "macro", "timing"],
    relatedMaps: ["Hanamura"],
  },
  {
    id: "fountain",
    term: "치유의 샘 (우물)",
    aliases: ["우물", "샘", "우물 빨기"],
    description:
      "요새·성채 옆에 있는 회복 시설. 클릭하면 20초간 최대 체력 40%, 최대 마나 30%를 회복하며 쿨타임은 2분이다.",
    details:
      "우물을 깨면 상대의 오브젝트 전 유지력이 크게 떨어진다. 우물 클릭 뒤 Shift+Z로 탈것 예약을 걸어두면 이동 손실이 없다.",
    tags: ["기본", "맵", "오브젝트"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["우물 빨고 옴", "적 탑 우물 먼저 깼어요"],
    lolEquivalents: ["꿀열매", "회복 우물"],
    relatedIds: ["reset", "fort", "wall"],
  },
  {
    id: "channeling",
    term: "채널링 (정신 집중)",
    aliases: ["정신집중", "캐스팅", "시전"],
    description: "공물·제단·용기사 탑승처럼 제자리에서 게이지를 채우는 상태, 또는 스킬 시전 유지 상태.",
    details:
      "오브젝트 채널링은 데미지를 1이라도 입으면 끊기므로 포킹으로 방해할 수 있다. 이동형 정신 집중 스킬(소냐 소용돌이 등)은 '멍해짐'이 아닌 '기절·침묵'으로만 끊긴다.",
    tags: ["오브젝트", "전투"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["공물 채널링 끊어!", "용기사 타는 중, 견제해!"],
    lolEquivalents: ["정신 집중", "채널링"],
    relatedIds: ["daze", "stun", "contest", "poking"],
    relatedMaps: ["CursedHollow", "TowersOfDoom", "DragonShire"],
  },
  {
    id: "turn_in",
    term: "입금 (반납)",
    aliases: ["반납", "제출", "보석 입금", "금화 반납"],
    description:
      "거미 여왕의 무덤(보석)이나 블랙하트 항만(금화)에서 모은 재화를 반납처에 넣어 오브젝트를 발동시키는 행동.",
    details: "죽으면 갖고 있던 보석·금화를 모두 떨어뜨리므로, 많이 들고 있을수록 시야 체크와 팀 호위가 필수다.",
    tags: ["오브젝트", "맵"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["보석 50개 모였어 입금 각 보자", "상대 입금 끊으러 가!"],
    relatedIds: ["objective", "channeling", "vision"],
    relatedMaps: ["TombOfTheSpiderQueen", "BlackheartsBay"],
  },
  {
    id: "shrine",
    term: "신단 · 신호기",
    aliases: ["신단", "신호기", "점령지", "발판", "거점"],
    description:
      "밟아서 점령 상태를 유지해야 게이지가 차거나 보상이 열리는 맵 거점(용의 둥지·브락시스 항전·볼스카야·불지옥 신단).",
    details: "브락시스 항전은 두 신호기를 모두 먹어야 저그가 차므로, 불리할 때 한쪽만 끊어줘도 시간을 크게 벌 수 있다.",
    tags: ["오브젝트", "맵"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["신호기 한쪽만 밟아줘", "신단 내주지 말고 비벼"],
    relatedIds: ["objective", "contest", "macro"],
    relatedMaps: ["DragonShire", "BraxisHoldout", "InfernalShrines", "VolskayaFoundry"],
  },
  {
    id: "global",
    term: "글로벌",
    aliases: ["글로벌 이동기", "운영캐", "텔포"],
    description: "맵 반대편으로 빠르게 합류할 수 있는 장거리 이동기 또는 그런 스킬을 가진 영웅.",
    details:
      "넓은 3라인 맵에서 반대편 경험치를 끝까지 먹다가 오브젝트 한타에 즉시 합류할 수 있어 운영 압박이 엄청나다.",
    tags: ["운영", "역할"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["적 데하카 글로벌 있으니 1대1 조심", "폴스 비행으로 바로 합류할게요"],
    lolEquivalents: ["텔포", "순간이동", "트페 궁", "쉔 궁"],
    relatedIds: ["soak", "macro", "timing"],
    relatedHeroes: ["Falstad", "Dehaka", "Brightwing", "Abathur"],
    relatedMaps: ["CursedHollow", "SkyTemple", "WarheadJunction"],
  },
  {
    id: "macro",
    term: "운영 (매크로)",
    aliases: ["매크로", "돌려깎기", "맵 리딩"],
    description: "5대5 정면 한타보다 라인 경험치, 용병 타이밍, 빈 라인 철거 등 맵 전체 흐름으로 이득을 굴리는 전략.",
    tags: ["운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["우리 한타 조합 약하니 운영으로 풀자", "지금은 운영 말고 모여서 싸워야 돼"],
    lolEquivalents: ["운영", "매크로", "스플릿 푸시"],
    relatedIds: ["soak", "camp", "rotation", "trade", "snowball"],
  },
  {
    id: "trade",
    term: "트레이드 (교환)",
    aliases: ["교환", "맞교환"],
    description:
      "오브젝트나 건물을 지키기 어려울 때, 손해를 감수하는 대신 반대편에서 캠프·요새·성채 등 다른 이득을 맞교환하는 판단.",
    tags: ["운영", "콜"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["탑 못 막아, 바텀 요새로 트레이드하자", "공물 주고 캠프 트레이드"],
    lolEquivalents: ["교환", "크로스 플레이"],
    relatedIds: ["give", "macro", "push"],
  },
  {
    id: "push",
    term: "푸시 (밀기)",
    aliases: ["밀기", "압박", "철거"],
    description: "돌격병·캠프·오브젝트와 함께 라인을 밀고 들어가 적 구조물(포탑·요새·성채·핵)을 파괴하는 행위.",
    tags: ["운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["불멸자 끼고 미드 끝까지 푸시하자", "한 웨이브만 밀고 합류할게"],
    lolEquivalents: ["푸시", "포탑 철거"],
    relatedIds: ["fort", "keep", "snowball", "backdoor"],
    relatedHeroes: ["Sylvanas", "Azmodan", "Zagara", "SgtHammer"],
  },
  {
    id: "snowball",
    term: "스노우볼",
    aliases: ["굴리기", "격차 벌리기"],
    description:
      "초반에 잡은 작은 우위를 경험치·특성차·캠프·요새 철거로 끊임없이 이어 붙여 역전 불가능하게 굳히는 흐름.",
    tags: ["운영"],
    level: "common",
    phase: "오브젝트 전",
    exampleCalls: ["10레벨 먼저 찍었으니 바로 스노우볼 굴리자"],
    lolEquivalents: ["스노우볼", "스노우볼링"],
    relatedIds: ["talent_gap", "push", "macro", "throw"],
  },

  // ============================================
  // 한타 · 전투 · 판정
  // ============================================
  {
    id: "teamfight",
    term: "한타",
    aliases: ["5대5", "싸움", "교전"],
    description: "양 팀 전원이 모여 오브젝트나 우두머리 등을 두고 벌이는 대규모 전투.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["20레벨 한타 지면 끝이야, 집중하자", "한타 대승! 바로 건물 밀자"],
    lolEquivalents: ["한타", "5대5 교전"],
    relatedIds: ["initiate", "focusing", "peel", "ult_ready"],
  },
  {
    id: "front_backline",
    term: "앞라인 · 뒷라인",
    aliases: ["앞라인", "뒷라인", "진형", "포지셔닝"],
    description:
      "전투 최전선에서 시야와 피해를 받아주는 탱커·투사(앞라인)와, 그 뒤에서 안전하게 딜·힐을 넣는 딜러·힐러(뒷라인).",
    details:
      "뒷라인이 앞라인보다 먼저 부쉬에 들어가거나, 힐러가 딸피 아군 살리겠다고 앞라인을 넘어가면 진형이 무너진다.",
    tags: ["역할", "전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["앞라인부터 안전하게 녹여", "우리 뒷라인 물렸어, 봐줘!"],
    lolEquivalents: ["앞라인", "뒷라인", "진형"],
    relatedIds: ["peel", "focusing", "initiate", "face_check"],
  },
  {
    id: "cc",
    term: "CC기 (군중 제어)",
    aliases: ["CC", "군중제어기", "메즈", "상태이상"],
    description: "기절·속박·침묵·실명·슬로우·밀치기 등 적의 이동이나 행동을 방해하는 모든 기술.",
    details:
      "히오스 한타는 CC 한 번으로 끝나기보다, 탱커의 첫 CC 뒤에 아군 CC를 겹치지 않게 이어 거는 'CC 연계'로 킬을 만든다.",
    tags: ["전투", "기본"],
    level: "common",
    phase: "한타",
    exampleCalls: ["CC 연계 완벽했다", "상대 CC 빠졌어 지금 들어가!"],
    lolEquivalents: ["CC기", "하드 CC"],
    relatedIds: ["stun", "daze", "silence", "blind", "cleanse", "unstoppable"],
    relatedHeroes: ["Anubarak", "Muradin", "ETC", "Uther"],
  },
  {
    id: "stun",
    term: "기절 (스턴)",
    aliases: ["스턴", "스텀"],
    description: "이동·공격·스킬 사용이 모두 막히고 모든 정신 집중(채널링) 스킬을 즉시 끊는 가장 강력한 CC 판정.",
    details: "넉백(멍해짐)과 달리 소냐의 소용돌이·키히라 궁극기 같은 이동형 정신 집중도 끊을 수 있다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["소 궁(광란의 도가니) 끊을 기절 아껴둬"],
    lolEquivalents: ["기절", "스턴"],
    relatedIds: ["daze", "cc", "channeling", "cleanse"],
    relatedHeroes: ["Muradin", "Uther", "Anubarak", "ETC"],
  },
  {
    id: "daze",
    term: "멍해짐 (넉백)",
    aliases: ["넉백", "밀치기", "데이즈"],
    description: "레이너 Q·타이커스 W·루시우 Q 같은 밀치기 스킬에 걸리는 짧은 행동 방해 판정.",
    details:
      "제자리 채널링(공물·정타족 궁 등)은 끊지만, 소냐의 소용돌이나 키히라 궁극기 같은 '이동형 정신 집중'은 끊지 못한다.",
    tags: ["전투"],
    level: "advanced",
    phase: "한타",
    exampleCalls: ["레이너 Q는 멍해짐이라 소냐 소용돌이 못 끊어"],
    lolEquivalents: ["넉백", "에어본(차이 있음)"],
    relatedIds: ["stun", "channeling", "cc"],
    relatedHeroes: ["Raynor", "Tychus", "Lucio", "Sonya"],
  },
  {
    id: "silence",
    term: "침묵",
    aliases: ["사일", "사일런스"],
    description: "스킬을 사용할 수 없는 상태. 이동과 기본 공격은 가능하지만 탈출기·힐·궁극기가 막힌다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["적 힐러 침묵 걸렸어 지금 녹여!", "스투코프 장판 침묵 조심"],
    lolEquivalents: ["침묵"],
    relatedIds: ["cc", "stun", "blind"],
    relatedHeroes: ["Stukov", "Alarak", "Brightwing", "Malfurion"],
  },
  {
    id: "blind",
    term: "실명",
    aliases: ["블라인드", "눈뽕"],
    description:
      "일반 공격(평타)이 100% 빗나가는 상태. 피해뿐 아니라 도살자 낙인 회복·일리단 쿨감 같은 평타 적중 효과도 모두 막힌다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["일리단 들어오면 바로 실명 걸어", "도살자 낙인 켰을 때 실명!"],
    lolEquivalents: ["실명 (티모 Q)"],
    relatedIds: ["cc", "silence", "peel"],
    relatedHeroes: ["LiLi", "Johanna", "Cassia", "Mei"],
  },
  {
    id: "cleanse",
    term: "정화 (클린즈)",
    aliases: ["클린즈", "저불 주기"],
    description: "아군에게 걸린 CC를 즉시 풀고 잠시 '저지 불가' 상태로 만들어 주는 힐러 핵심 스킬/특성.",
    details:
      "이미 CC를 맞은 뒤 풀어줄 수도 있지만, 켈투자드 사슬·정타족 궁처럼 예고된 CC가 들어오기 직전에 미리 걸어 무효화하면 최고의 세이브가 된다.",
    tags: ["전투", "역할"],
    level: "common",
    phase: "한타",
    exampleCalls: ["켈투자드 궁 생각해서 정화 아껴둘게", "정화 쿨이에요 조심!"],
    lolEquivalents: ["미카엘", "정화", "수은"],
    relatedIds: ["unstoppable", "save", "cc"],
    relatedHeroes: ["Uther", "Rehgar", "Whitemane", "Brightwing"],
  },
  {
    id: "unstoppable",
    term: "저지 불가 (저불)",
    aliases: ["저불", "언스토퍼블", "CC 면역"],
    description: "모든 CC기에 면역이 되는 상태. 이동과 스킬 사용이 자유롭지만 들어오는 데미지는 그대로 받는다.",
    details: "요한나 D, 데스윙 패시브, 타이커스 오딘 탑승 모션, 가로쉬 아군 던지기(참전) 등이 대표적이다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["저불 켰으니 CC 아끼고 딜만 넣어", "요한나 저불 빠졌다 지금 물어!"],
    lolEquivalents: ["저지 불가", "올라프 궁"],
    relatedIds: ["cleanse", "stasis", "invulnerable", "cc"],
    relatedHeroes: ["Johanna", "Deathwing", "Garrosh", "Tychus"],
  },
  {
    id: "stasis",
    term: "정지 (얼방)",
    aliases: ["얼방", "존야", "시간 정지"],
    description: "아무 행동도 못 하는 대신 모든 피해와 CC에서 완전히 보호받으며 시간을 버는 상태.",
    details:
      "제이나 얼음 방패, 제라툴 공허의 감옥, 크로미 시간의 덫 등이 있다. 정지가 풀리는 정확한 타이밍에 CC를 깔아두는 연계가 자주 나온다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["제이나 얼방 썼어, 풀릴 때 맞춰서 스턴!", "공허의 감옥으로 적 힐러 묶음"],
    lolEquivalents: ["존야", "바드 궁", "초시계"],
    relatedIds: ["unstoppable", "invulnerable", "protected"],
    relatedHeroes: ["Jaina", "Zeratul", "Chromie", "Mei"],
  },
  {
    id: "invulnerable",
    term: "무적",
    aliases: ["천보", "성축", "무적기"],
    description: "모든 피해와 CC를 받지 않으며, 아예 공격 대상 자체에서 제외되는 최상위 방어 상태.",
    details:
      "'보호'와 달리 투사체가 통과하므로 아군 대신 스킬을 맞아줄 수 없으며, 상대 적중 퀘스트 스택도 쌓이지 않는다.",
    tags: ["전투"],
    level: "advanced",
    phase: "한타",
    exampleCalls: ["우서 천보(무적) 빠졌어, 지금 포커싱!"],
    lolEquivalents: ["케일 궁", "타릭 궁"],
    relatedIds: ["protected", "stasis", "unstoppable", "save"],
    relatedHeroes: ["Uther", "Tyrael", "Anduin"],
  },
  {
    id: "protected",
    term: "보호",
    aliases: ["프로텍트", "무적 방패", "튕겨내기"],
    description:
      "들어오는 모든 피해를 0으로 막아내는 상태. 단, 공격 자체는 맞으므로 CC에 걸리고 상대 적중 퀘스트 스택도 쌓인다.",
    details:
      "메디브 의지의 힘(W), 바리안 방어(W), 겐지 튕겨내기(W)가 대표적이다. 보호가 켜진 적에게 헛딜이나 퀘스트 반사 피해를 조심해야 한다.",
    tags: ["전투"],
    level: "advanced",
    phase: "한타",
    exampleCalls: ["겐지 보호(튕겨내기) 켰어 딜 멈춰!", "보호 상태여도 스턴은 들어가!"],
    lolEquivalents: ["피해 무효화", "피오라 응수"],
    relatedIds: ["invulnerable", "stasis", "cc", "save"],
    relatedHeroes: ["Medivh", "Varian", "Genji"],
  },
  {
    id: "armor",
    term: "방어력",
    aliases: ["물방", "마방", "기술 방어력", "방깎"],
    description: "받는 피해를 퍼센트(%) 단위로 줄여 주는 수치. 방어력 25면 받는 피해가 25% 줄어든다.",
    details:
      "방어력 증가·감소 효과는 중첩되지 않고 가장 큰 수치 하나만 적용되며, 최대 체력 비례 피해(%딜)는 방어력을 무시한다.",
    tags: ["전투", "기본"],
    level: "advanced",
    phase: "한타",
    exampleCalls: ["가로쉬 체력 낮아서 방어력 높아, %딜로 녹여", "방깎 걸렸어 지금 점사!"],
    lolEquivalents: ["방어력", "마법 저항력", "고정 피해"],
    lolTrap:
      "롤처럼 여러 버프가 합산되지 않고 가장 높은 방어력(또는 방깎) 하나만 적용된다. 방깎 스킬을 동시에 겹쳐 쓰면 손해다.",
    relatedIds: ["focusing", "bruiser_camp"],
    relatedHeroes: ["Garrosh", "Deathwing", "Uther", "Tychus"],
  },
  {
    id: "save",
    term: "세이브 (구출)",
    aliases: ["구출", "살리기", "끌어오기"],
    description: "죽기 직전인 아군을 힐·보호막·무적·정화·위치 이동 스킬로 살려내는 플레이.",
    tags: ["전투", "역할"],
    level: "common",
    phase: "한타",
    exampleCalls: ["안두인 D(신념의 도약)로 세이브 가능!", "우서 천보 세이브 미쳤다"],
    lolEquivalents: ["세이브", "쓰레쉬 랜턴", "탐 켄치"],
    relatedIds: ["cleanse", "invulnerable", "protected", "peel"],
    relatedHeroes: ["Anduin", "Uther", "Medivh", "Garrosh"],
  },
  {
    id: "poking",
    term: "포킹 (견제)",
    aliases: ["견제", "짤짤이", "원거리 견제"],
    description: "본격적인 한타가 열리기 전, 긴 사거리 스킬로 적 체력을 미리 깎아두거나 오브젝트 채널링을 끊는 플레이.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["무리하게 들어가지 말고 포킹으로 피 먼저 빼자", "크로미 포킹으로 공물 계속 끊어"],
    lolEquivalents: ["포킹", "견제"],
    relatedIds: ["channeling", "kiting", "front_backline"],
    relatedHeroes: ["Chromie", "Hanzo", "LiMing", "Junkrat"],
  },
  {
    id: "kiting",
    term: "카이팅",
    aliases: ["거리재기", "치고 빠지기"],
    description: "적과의 사거리를 일정하게 유지하며, 근접 적이 붙지 못하게 뒤로 빠지면서 일방적으로 공격하는 컨트롤.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["레이너 카이팅 좋네", "탱커한테 쫓기면서 카이팅만 해도 이겨"],
    lolEquivalents: ["카이팅", "거리 조절"],
    relatedIds: ["stutter_step", "poking", "front_backline"],
    relatedHeroes: ["Raynor", "Valla", "Lunara", "Tracer"],
  },
  {
    id: "stutter_step",
    term: "평캔 (무빙샷)",
    aliases: ["무빙샷", "스터터 스텝", "A땅"],
    description:
      "기본 공격 직후 생기는 후딜레이 사이에 이동을 섞어, 제자리에 멈춰 서지 않고 계속 움직이며 공격하는 컨트롤.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["무빙샷으로 스킬 다 피했다", "평타 치고 한 걸음씩 빠지면서 때려"],
    lolEquivalents: ["카이팅", "평캔", "무빙샷"],
    relatedIds: ["kiting", "body_block"],
    relatedHeroes: ["Valla", "Raynor", "Cassia", "Greymane"],
  },
  {
    id: "body_block",
    term: "바디블락 (길막)",
    aliases: ["길막", "몸대기", "몸막"],
    description: "히오스의 영웅 충돌 판정을 이용해 내 영웅 몸으로 적의 퇴로나 진입 경로를 막아 도주를 방해하는 기술.",
    details:
      "히오스는 롤보다 영웅 충돌 크기가 커서, CC기가 다 빠져도 탱커·투사의 길막만으로 킬을 만드는 장면이 매우 자주 나온다.",
    tags: ["전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["디아블로 바디블락으로 잡았다!", "길막 굿"],
    lolEquivalents: ["길막", "유닛 충돌"],
    lolTrap:
      "롤보다 영웅 충돌 판정이 훨씬 뚜렷하다. 덩치 큰 탱커가 퇴로에 서기만 해도 이동기 없는 적은 빠져나가지 못한다.",
    relatedIds: ["peel", "stutter_step", "initiate"],
    relatedHeroes: ["Diablo", "Johanna", "Arthas", "Chen"],
  },
  {
    id: "dive",
    term: "다이브",
    aliases: ["타워 다이브", "돌진", "들어가기"],
    description: "적 포탑 사거리 안이나 적진 한가운데로 위험을 감수하고 뛰어들어 핵심 대상을 잡아내는 공격.",
    details:
      "소환수(레가르 토템, 나지보 덩치 등)가 영웅보다 포탑 어그로 우선순위가 높으니 활용하면 피해를 줄일 수 있다.",
    tags: ["전투", "운영"],
    level: "common",
    phase: "한타",
    exampleCalls: ["요새 안으로 다이브 치자", "상대 다이브 조합이니 받아칠 준비"],
    lolEquivalents: ["타워 다이브", "돌진 조합"],
    relatedIds: ["initiate", "peel", "throw"],
    relatedHeroes: ["Tyrael", "Illidan", "Genji", "Anubarak"],
  },
  {
    id: "ult_ready",
    term: "궁온 (궁 있음)",
    aliases: ["궁on", "궁있음", "궁 쿨"],
    description:
      "10레벨 궁극기(R)의 쿨타임이 돌아와 사용할 수 있다는 팀 콜. 반대로 없으면 '궁 없음 + 남은 초'를 말해준다.",
    tags: ["콜", "전투"],
    level: "common",
    phase: "한타",
    exampleCalls: ["소 궁온, 들어가면 바로 깔게요", "저 궁 20초 남았어요 조금만 천천히"],
    lolEquivalents: ["궁온", "궁 체크"],
    relatedIds: ["talent_gap", "timing", "teamfight"],
  },
  {
    id: "low_hp",
    term: "딸피",
    aliases: ["개피", "빈사", "마무리"],
    description: "체력이 거의 바닥나 한두 대만 더 맞으면 죽는 상태.",
    details: "딸피 하나 잡겠다고 시야 없는 곳까지 깊게 추격하다가 역으로 잘리는 실수가 내전에서 가장 흔하다.",
    tags: ["전투", "콜"],
    level: "common",
    phase: "한타",
    exampleCalls: ["제이나 딸피야 마무리!", "딸피 쫓지 마, 거기 시야 없어"],
    lolEquivalents: ["딸피", "킬각"],
    relatedIds: ["focusing", "throw", "retreat"],
  },
  {
    id: "chain_death",
    term: "줄초상",
    aliases: ["줄죽음", "릴레이 데스", "차례로 잘림", "각개격파"],
    description:
      "팀원들이 동시에 모이지 못하고 한 명씩 차례로 싸우다 연달아 죽어, 부활 타이밍이 계속 어긋나는 최악의 패턴.",
    details:
      "한 명이 잘렸을 때 남은 팀원이 무리하게 비비거나 구하러 들어가다 같이 죽으면 2분 넘게 5대5를 못 하게 된다.",
    tags: ["전투", "콜", "운영"],
    level: "common",
    phase: "한타",
    exampleCalls: ["줄초상 나면 안 돼, 다 부활할 때까지 기다려!", "한 명 잘렸으니 바로 빼자"],
    lolEquivalents: ["각개격파", "릴레이 데스"],
    relatedIds: ["retreat", "throw", "contest"],
  },
  {
    id: "throw",
    term: "뇌절 (던짐)",
    aliases: ["던짐", "급발진", "무리수", "쓰로우"],
    description: "유리한 경기에서 욕심을 부려 무리하게 들어가거나 우두머리를 치다가 역전의 빌미를 주는 실수.",
    details: "특히 16~20레벨 후반엔 부활 대기시간이 50~65초에 달해 단 한 번의 뇌절로 그대로 핵이 깨진다.",
    tags: ["전투", "운영", "콜"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["성채만 깨고 빠져, 뇌절 ㄴㄴ!", "거기서 우두 치다 뇌절했네"],
    lolEquivalents: ["쓰로우", "던짐", "뇌절"],
    relatedIds: ["retreat", "boss", "chain_death", "core_call"],
  },

  // ============================================
  // 후반 · 건물 · 마무리
  // ============================================
  {
    id: "fort",
    term: "요새 (1차)",
    aliases: ["1차", "앞요새", "요새 철거"],
    description:
      "각 라인의 1차 핵심 방어 건물. 파괴 시 팀 초당 경험치 수급이 늘어나고, 이후 3웨이브마다 아군 투석기가 생성된다.",
    details: "요새 파괴 직후 한 번에 큰 경험치가 들어오는 게 아니라, 경기 끝까지 지속되는 초당 경험치 보너스가 켜진다.",
    tags: ["맵", "오브젝트", "운영"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["미드 요새 먼저 밀자", "요새 깨서 투석기 나오기 시작함"],
    lolEquivalents: ["1차 포탑", "2차 포탑"],
    lolTrap: "요새를 깨도 투석기가 안 나오는 게 아니라 3웨이브마다 생성되어 라인이 서서히 밀리기 시작한다.",
    relatedIds: ["keep", "catapult", "wall", "fountain"],
  },
  {
    id: "keep",
    term: "성채 (2차)",
    aliases: ["2차", "억제기", "성채 철거"],
    description:
      "본진 앞 2차 방어 건물. 파괴 시 해당 라인에서 매 웨이브마다 강력한 투석기가 생성되고, 적 핵을 직접 공격할 수 있게 된다.",
    details:
      "성채 하나를 먼저 밀어 두면 상대는 후반 내내 투석기를 막느라 인원이 묶여 오브젝트·우두머리 주도권을 잃는다.",
    tags: ["맵", "오브젝트", "운영"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["성채만 깨고 빠져!", "탑 성채 날아가서 투석기 계속 온다"],
    lolEquivalents: ["억제기", "내부 포탑"],
    lolTrap: "롤 억제기와 달리 성채는 재생성되지 않는다. 한 번 밀리면 경기 끝까지 매 웨이브 투석기가 나온다.",
    relatedIds: ["fort", "catapult", "core", "core_call"],
  },
  {
    id: "catapult",
    term: "투석기",
    aliases: ["캐터펄트", "공성차", "슈퍼미니언"],
    description:
      "적 요새를 깨면 3웨이브마다, 성채를 깨면 매 웨이브마다 생성되어 먼 거리에서 건물과 핵을 때리는 공성 유닛.",
    details: "성채가 깨진 뒤 투석기 2~3대가 쌓이면 영웅 없이도 핵 보호막과 체력을 순식간에 녹인다.",
    tags: ["운영", "맵"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["본진 투석기 쌓였어, 한 명 가서 정리해줘"],
    lolEquivalents: ["슈퍼 미니언", "대포 미니언"],
    relatedIds: ["fort", "keep", "core", "wave"],
  },
  {
    id: "wall",
    term: "문 · 자투리 벽",
    aliases: ["문", "벽", "대문", "자투리 벽", "성문"],
    description:
      "요새·성채 앞을 막는 방어 구조물. 문은 아군만 자유롭게 통과할 수 있고, 포탑 바깥쪽 '자투리 벽'은 체력이 매우 낮다.",
    details:
      "자투리 벽에도 상대 시야가 걸려 있으므로 틈날 때 깨두는 게 좋으며, 적진에 갇힌 아군 탈출로를 뚫을 때도 체력이 가장 낮은(포탑의 1/3) 자투리 벽을 때리는 게 빠르다.",
    tags: ["맵", "오브젝트"],
    level: "common",
    phase: "라인전",
    exampleCalls: ["문 뒤로 빠져!", "자투리 벽 깨서 탈출로 열어줘"],
    lolEquivalents: ["포탑 앞 방벽"],
    relatedIds: ["fort", "vision", "fountain", "save"],
  },
  {
    id: "boss",
    term: "우두머리 (우두)",
    aliases: ["우두", "보스", "우두머리 캠프"],
    description:
      "맵에서 가장 강력한 중립 몬스터. 점령 시 엄청난 체력과 공성력으로 라인을 밀어 성채·핵까지 직행할 수 있다.",
    details:
      "처치 후 바닥 점령 원을 뺏기면 그대로 역전당한다. 적 2~3명이 죽었거나 반대편에 확실히 보일 때만 시도하자(일명 '쓰로우 핏' 주의).",
    tags: ["캠프", "오브젝트", "운영", "콜"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["적 3명 죽었어 바로 우두 ㄱㄱ!", "상대 안 보여, 우두 체크해야 돼"],
    lolEquivalents: ["바론", "내셔 남작"],
    relatedIds: ["camp", "throw", "core_call", "push"],
    relatedMaps: ["CursedHollow", "SkyTemple", "AlteracPass", "WarheadJunction"],
  },
  {
    id: "backdoor",
    term: "백도어",
    aliases: ["엘리전", "빈집털이", "몰래 핵"],
    description: "상대가 오브젝트나 반대편 라인에 시선이 쏠린 틈을 타 몰래 성채나 핵을 파괴하는 기습 전략.",
    tags: ["운영"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["얘네 백도어 옴, 바로 귀환(B)!", "우리 5명 다 살았으니 그냥 백도어로 끝내자"],
    lolEquivalents: ["백도어", "엘리전"],
    relatedIds: ["core", "core_call", "global", "push"],
    relatedHeroes: ["Falstad", "Medivh", "Tyrael", "Zagara"],
  },
  {
    id: "core",
    term: "핵 (코어)",
    aliases: ["코어", "넥서스"],
    description:
      "본진 가장 안쪽의 최종 목표물. 파괴하면 즉시 승리한다. (파멸의 탑은 직접 공격 불가, 제단 포격으로만 피해)",
    details: "핵 보호막(체력의 50%)은 비전투 시 빠르게 회복되지만, 한 번 깎인 실제 체력은 회복되지 않는다.",
    tags: ["기본", "맵", "오브젝트"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["핵 피 30%야, 다음 턴에 끝낼 수 있어", "핵 점사!"],
    lolEquivalents: ["넥서스"],
    relatedIds: ["core_call", "keep", "catapult", "backdoor"],
    relatedMaps: ["TowersOfDoom"],
  },
  {
    id: "core_call",
    term: "핵각",
    aliases: ["끝내기", "엔딩각", "핵 점사"],
    description:
      "후반 한타 대승 후 적 부활 시간 안에 캠프·우두를 치지 않고 곧장 적 핵을 밀어 경기를 끝낼 수 있는 타이밍.",
    details:
      "20레벨 이후 적 3~4명이 죽고 성채가 하나라도 열려 있다면, 우두머리보다 바로 핵으로 달리는 편이 훨씬 안전하게 끝나는 경우가 많다.",
    tags: ["콜", "운영"],
    level: "common",
    phase: "후반·마무리",
    exampleCalls: ["적 4명 50초 남음, 우두 말고 바로 핵각!", "아직 성채 있어서 핵각 안 나와, 성채만 깨고 빼자"],
    lolEquivalents: ["넥서스각", "엔딩각"],
    relatedIds: ["core", "keep", "boss", "throw"],
  },
] as const;

export const GLOSSARY_ENTRY_BY_ID: ReadonlyMap<string, GlossaryEntry> = new Map(
  GLOSSARY_ENTRIES.map((entry) => [entry.id, entry]),
);

// ============================================
// 헷갈리는 판정 · 개념 VS 비교 카드 (6선)
// ============================================
export const GLOSSARY_COMPARISONS: readonly GlossaryComparison[] = [
  {
    id: "stun-vs-daze",
    title: "기절 vs 멍해짐(넉백)",
    subtitle: "밀치기 스킬로 소냐 소용돌이가 왜 안 끊길까?",
    columns: [
      { label: "기절 (스턴)", entryId: "stun", badge: "완전 차단" },
      { label: "멍해짐 (넉백)", entryId: "daze", badge: "부분 차단" },
    ],
    rows: [
      { criterion: "제자리 채널링 (공물·정타족 궁)", values: ["끊김", "끊김"] },
      { criterion: "이동형 정신 집중 (소냐 E·키히라 R)", values: ["끊김", "안 끊김 (밀려나며 계속 시전)"] },
      { criterion: "대표 스킬", values: ["무라딘 Q, 우서 E, 정타족 Q", "레이너 Q, 타이커스 W, 루시우 Q"] },
    ],
    takeaway: "상대에 소냐·키히라·리 리·정타족이 있을 때는 '넉백'과 '기절'을 구분해서 CC를 배정해야 한다.",
    relatedEntryIds: ["stun", "daze", "channeling", "cc"],
    relatedTipIds: ["tip-daze-vs-stun", "tip-artanis-blade-dash"],
    relatedHeroes: ["Muradin", "Raynor", "Tychus", "Sonya", "Qhira"],
  },
  {
    id: "invulnerable-vs-protected",
    title: "무적 vs 보호",
    subtitle: "둘 다 피가 안 닳는데, 한타 판정은 완전히 다르다",
    columns: [
      { label: "무적", entryId: "invulnerable", badge: "피격 자체 제외" },
      { label: "보호", entryId: "protected", badge: "피해만 0" },
    ],
    rows: [
      { criterion: "CC기 적중 여부", values: ["면역 (안 걸림)", "걸림 (기절·침묵·속박 가능)"] },
      { criterion: "아군 대신 논타겟 막아주기", values: ["불가 (투사체가 관통)", "가능 (몸으로 막아줌)"] },
      { criterion: "상대 적중 퀘스트 스택", values: ["안 쌓임", "쌓임 (주의!)"] },
      { criterion: "대표 스킬", values: ["우서 천상의 보호막, 티리엘 축성", "메디브 W, 바리안 W, 겐지 W"] },
    ],
    takeaway:
      "보호가 켜진 적에게는 딜을 아끼고 CC로 묶어두면 된다. 반대로 무적 아군은 뒤에 있는 딜러 대신 스킬을 못 막아준다.",
    relatedEntryIds: ["invulnerable", "protected", "stasis", "cc"],
    relatedTipIds: ["tip-invulnerable-vs-protected"],
    relatedHeroes: ["Uther", "Tyrael", "Medivh", "Varian", "Genji"],
  },
  {
    id: "fort-vs-keep",
    title: "요새(1차) vs 성채(2차)",
    subtitle: "요새를 밀어도 투석기가 나온다 (3웨이브 vs 매 웨이브)",
    columns: [
      { label: "요새 (1차)", entryId: "fort", badge: "초중반 목표" },
      { label: "성채 (2차)", entryId: "keep", badge: "후반 승부처" },
    ],
    rows: [
      { criterion: "파괴 시 투석기 생성", values: ["3웨이브마다 1대 생성", "매 웨이브마다 1대 생성"] },
      { criterion: "경험치 효과", values: ["팀 초당 경험치 영구 증가", "팀 초당 경험치 추가 증가"] },
      { criterion: "핵 공격 가능 여부", values: ["아직 불가", "해당 라인 성채 파괴 시 핵 공격 가능"] },
      { criterion: "재생성 여부 (롤과 차이)", values: ["재생성 안 됨", "재생성 안 됨 (영구 압박)"] },
    ],
    takeaway:
      "한타를 이겼다면 귀환하지 말고 요새·성채로 이득을 전환하자. 성채 하나만 먼저 깨도 후반 운영 주도권이 완전히 넘어온다.",
    relatedEntryIds: ["fort", "keep", "catapult", "core"],
    relatedTipIds: ["tip-fort-keep-catapults", "tip-core-shield"],
  },
  {
    id: "unstoppable-vs-stasis",
    title: "저지 불가(저불) vs 정지(얼방)",
    subtitle: "움직일 수 있느냐, 데미지를 받느냐의 차이",
    columns: [
      { label: "저지 불가 (저불)", entryId: "unstoppable", badge: "CC 면역 + 자유 행동" },
      { label: "정지 (얼방)", entryId: "stasis", badge: "행동 불가 + 완전 보호" },
    ],
    rows: [
      { criterion: "이동 · 공격 · 스킬 사용", values: ["가능", "불가능 (제자리 고정)"] },
      { criterion: "들어오는 피해", values: ["그대로 받음", "모두 무시 (0 피해)"] },
      { criterion: "CC기 적중", values: ["면역", "면역"] },
      {
        criterion: "대표 스킬",
        values: ["요한나 D, 정화, 가로쉬 참전, 오딘 탑승", "제이나 얼방, 제라툴 공허의 감옥, 메이 빙벽"],
      },
    ],
    takeaway:
      "저불 켠 적에게는 CC를 아끼고 평타·스킬 딜로 녹이고, 정지(얼방) 쓴 적은 풀리는 타이밍에 맞춰 CC를 깔아두자.",
    relatedEntryIds: ["unstoppable", "stasis", "cleanse", "invulnerable"],
    relatedTipIds: ["tip-garrosh-into-the-fray", "tip-tychus-odin-unstoppable"],
    relatedHeroes: ["Johanna", "Garrosh", "Jaina", "Zeratul"],
  },
  {
    id: "give-vs-contest-vs-trade",
    title: "줄건줘 vs 비비기 vs 트레이드",
    subtitle: "오브젝트가 불리할 때 3가지 선택 기준",
    columns: [
      { label: "줄건줘", entryId: "give", badge: "교전 회피" },
      { label: "비비기", entryId: "contest", badge: "시간 벌기" },
      { label: "트레이드", entryId: "trade", badge: "반대편 교환" },
    ],
    rows: [
      {
        criterion: "언제 쓰나?",
        values: [
          "9대10 특성차, 4대5 수적 열세",
          "아군이 3~5초 내 합류 가능할 때",
          "오브젝트 포기 대신 반대편 철거 가능할 때",
        ],
      },
      {
        criterion: "핵심 행동",
        values: [
          "오브젝트 포기 + 경험치 따라잡기",
          "안 죽는 선에서 점령만 살짝 끊기",
          "반대 라인 요새·캠프·우두로 맞교환",
        ],
      },
      {
        criterion: "흔한 실수",
        values: [
          "후반 성채·핵 직결 오브젝트까지 포기",
          "4대5인데 혼자 들어가 죽어 줄초상 유발",
          "교환 없이 본진에서 멍하니 시간 낭비",
        ],
      },
    ],
    takeaway:
      "특성이 밀렸거나 인원이 부족하면 비비다 죽지 말고 '줄건줘 + 반대편 트레이드'가 동호회 내전 역전의 정석이다.",
    relatedEntryIds: ["give", "contest", "trade", "talent_gap"],
    relatedTipIds: ["tip-talent-tier-gap", "tip-braxis-beacons"],
    relatedMaps: ["CursedHollow", "BraxisHoldout", "TowersOfDoom"],
  },
  {
    id: "xp-globe-vs-regen-globe",
    title: "경험치 구슬 vs 재생의 구슬",
    subtitle: "라인에서 떨어지는 두 구슬, 놓치면 손해가 다르다",
    columns: [
      { label: "경험치 구슬", entryId: "xp_globe", badge: "보라색 · 팀 레벨" },
      { label: "재생의 구슬", entryId: "regen_globe", badge: "초록색 · 체력/마나" },
    ],
    rows: [
      { criterion: "드랍 조건", values: ["모든 적 돌격병 처치 시", "가운데 마법사 돌격병 처치 시"] },
      { criterion: "획득 팁", values: ["직접 막타 치면 안 주워도 즉시 획득", "주변 아군 전체에 회복 공유"] },
      { criterion: "주의할 점", values: ["부쉬 안에서는 끌려오지 않음", "시간 지나면 중립화되어 적도 먹을 수 있음"] },
    ],
    takeaway:
      "불리한 라인전에서는 원거리 스킬 막타로 경험치 구슬을 안전하게 챙기고, 대치 중엔 너무 멀리서 웨이브를 밀어 상대에게 재생의 구슬을 넘기지 말자.",
    relatedEntryIds: ["xp_globe", "regen_globe", "soak", "wave"],
    relatedTipIds: ["tip-last-hit-xp", "tip-regen-globe-denial"],
  },
] as const;
