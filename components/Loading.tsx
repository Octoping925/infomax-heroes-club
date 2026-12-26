import { Spinner } from "@/components/ui/spinner";

export function Loading() {
  return (
    <div className="flex justify-center py-12">
      <div className="flex items-center gap-3 text-gray-400">
        <Spinner className="size-5 text-primary" />
        로딩 중...
      </div>
    </div>
  );
}
