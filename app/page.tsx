import Image from "next/image";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";

interface Routine {
  readonly cadence: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly action: string;
}

interface Destination {
  readonly href: string;
  readonly title: string;
  readonly description: string;
}

const routines: Routine[] = [
  {
    cadence: "격주",
    title: "점심 내전",
    description: "점심시간에 5대5로 붙습니다. 새 조합을 시험하고 팀 호흡을 맞춥니다.",
    href: "/match-history",
    action: "최근 경기 보기",
  },
  {
    cadence: "상시",
    title: "전적 복기",
    description: "승률, 조합, 상대 전적, 개인 폼을 숫자로 다시 확인합니다.",
    href: "/stats",
    action: "통계 보기",
  },
  {
    cadence: "필요할 때",
    title: "초보 온보딩",
    description: "처음 온 사람도 가이드와 단어장으로 용어와 분위기를 먼저 익힙니다.",
    href: "/guide",
    action: "입문 가이드 읽기",
  },
  {
    cadence: "매월",
    title: "오프라인 모임",
    description: "저녁을 같이 먹고, 그날 모임을 사진으로 남깁니다.",
    href: "/gallery",
    action: "모임 사진 보기",
  },
];

const destinations: Destination[] = [
  { href: "/stats", title: "통계", description: "승률, 조합, 플레이어 폼과 상대 전적" },
  { href: "/matchup", title: "매치업", description: "팀이 정해지면 예상 승률과 관전 포인트" },
  { href: "/tier", title: "메타 티어", description: "Heroes Profile 기준 영웅별 역할 티어" },
  { href: "/match-history", title: "전적", description: "지난 내전 결과를 최신순으로" },
  { href: "/guide", title: "가이드", description: "롤 유저를 위한 입문서와 조합 구성법" },
  { href: "/glossary", title: "단어장", description: "처음 듣는 히오스 용어 정리" },
];

// 홈에는 멤버 사진 대신 게임 영웅 초상화만 쓴다.
const portraitWall = [
  "Varian",
  "Chromie",
  "Mei",
  "Alarak",
  "Raynor",
  "Muradin",
  "Sonya",
  "Tassadar",
  "LiLi",
  "Jaina",
  "Illidan",
  "Kerrigan",
  "Diablo",
  "Tyrael",
  "Malfurion",
  "Genji",
  "Thrall",
  "Zeratul",
  "Uther",
  "Valla",
  "Anubarak",
  "Johanna",
  "Tracer",
  "Arthas",
  "Ana",
  "Garrosh",
  "Kaelthas",
  "Sylvanas",
  "Rehgar",
  "Stitches",
  "Nova",
  "Leoric",
];

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";
// TopBar와 좌우 끝선을 맞춘다.
const wrap = "mx-auto w-full max-w-[75rem] px-4 md:px-6";
const h2Style = "text-2xl font-bold tracking-tight text-white sm:text-4xl";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="🏠 히오스 동호회" value="home" />

      <main>
        <section className="flex lg:min-h-[calc(100svh-4.5rem)] lg:items-center">
          <div
            className={`${wrap} grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14`}
          >
            <div>
              <h1
                className="landing-sequence text-[clamp(2.25rem,5vw,3.75rem)] font-bold leading-[1.1] tracking-tight text-white"
                style={{ animationDelay: "80ms" }}
              >
                연합인포맥스
                <br />
                사내 히오스 동호회
              </h1>
              <p
                className="landing-sequence mt-5 max-w-md text-base leading-7 text-gray-400 sm:text-lg sm:leading-8"
                style={{ animationDelay: "180ms" }}
              >
                격주 점심마다 5대5 내전을 하고, 경기 기록을 이 사이트에 남깁니다. 활동 멤버는 13명 이상입니다.
              </p>
              <div className="landing-sequence mt-8 flex flex-wrap gap-3" style={{ animationDelay: "280ms" }}>
                <Link
                  href="/stats"
                  className={`inline-flex min-h-11 items-center rounded-lg bg-cyan-500 px-5 text-sm font-semibold text-black transition hover:bg-cyan-400 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px ${focusRing}`}
                >
                  통계 보기
                </Link>
                <Link
                  href="/guide"
                  className={`inline-flex min-h-11 items-center rounded-lg bg-white/5 px-5 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/10 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px ${focusRing}`}
                >
                  입문 가이드 읽기
                </Link>
              </div>
            </div>

            <ul
              aria-hidden="true"
              className="landing-sequence grid grid-cols-8 gap-1.5 sm:gap-2.5"
              style={{ animationDelay: "200ms" }}
            >
              {portraitWall.map((name) => (
                <li
                  key={name}
                  className="relative aspect-square overflow-hidden rounded-lg bg-white/5 ring-1 ring-white/10"
                >
                  <Image
                    fill
                    src={`/heroes/${name}.png`}
                    alt=""
                    className="object-cover"
                    sizes="(min-width: 1024px) 80px, 12vw"
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-white/2.5 py-20 sm:py-28">
          <div className={`${wrap} grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14`}>
            <div>
              <h2 className={h2Style}>동호회 일정</h2>
              <p className="mt-3 max-w-sm text-base leading-7 text-gray-400">
                내전은 격주 점심에, 오프라인 모임은 한 달에 한 번 합니다.
              </p>
            </div>

            <ol className="border-t border-white/10">
              {routines.map((routine) => (
                <li key={routine.title} className="border-b border-white/10">
                  <Link
                    href={routine.href}
                    className={`group grid gap-x-6 gap-y-1 py-5 transition-colors active:bg-white/5 sm:grid-cols-[5.5rem_minmax(0,1fr)_auto] sm:items-baseline ${focusRing}`}
                  >
                    <span className="text-sm font-semibold text-cyan-400">{routine.cadence}</span>
                    <span>
                      <span className="block text-lg font-semibold text-white">{routine.title}</span>
                      <span className="mt-1 block text-sm leading-6 text-gray-400">{routine.description}</span>
                    </span>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-gray-300 transition group-hover:text-white sm:mt-0">
                      {routine.action}
                      <span
                        aria-hidden="true"
                        className="transition-transform duration-300 motion-safe:group-hover:translate-x-1"
                      >
                        →
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className={wrap}>
            <h2 className={h2Style}>사이트 메뉴</h2>
            <p className="mt-3 max-w-lg text-base leading-7 text-gray-400">
              내전 전에는 매치업과 티어를, 내전 뒤에는 통계와 전적을 엽니다.
            </p>

            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {destinations.map((destination) => (
                <li key={destination.href}>
                  <Link
                    href={destination.href}
                    className={`group flex h-full items-start justify-between gap-4 rounded-xl bg-white/5 p-6 ring-1 ring-white/10 transition duration-300 hover:bg-white/8 hover:ring-cyan-400/40 active:bg-white/10 motion-safe:hover:-translate-y-0.5 ${focusRing}`}
                  >
                    <span>
                      <span className="block text-lg font-semibold text-white">{destination.title}</span>
                      <span className="mt-1.5 block text-sm leading-6 text-gray-400">{destination.description}</span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-gray-500 transition duration-300 group-hover:text-cyan-400 motion-safe:group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <blockquote className="mt-16 border-l-2 border-cyan-400 pl-5">
              <p className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                &quot;승리에 우연은 없습니다.&quot;
              </p>
              <footer className="mt-2 text-sm text-gray-400">채수관</footer>
            </blockquote>
          </div>
        </section>
      </main>
    </div>
  );
}
