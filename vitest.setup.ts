import { vi } from "vitest";

// revalidatePath는 Next.js 요청 컨텍스트 밖에서 호출하면 예외를 던지므로 테스트에서는 no-op으로 대체한다.
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
