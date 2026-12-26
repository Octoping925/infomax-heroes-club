"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";

interface ConfirmOptions {
  readonly title: string;
  readonly description?: string;
  readonly confirmLabel?: string;
  readonly destructive?: boolean;
  /** 지정하면 이 문구를 똑같이 입력해야 확인 버튼이 켜진다. */
  readonly requiredText?: string;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** window.confirm 대신 쓰는 확인 창. `if (!(await confirm({ title }))) return;` 형태로 부른다. */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm은 ConfirmProvider 안에서만 쓸 수 있습니다.");
  return confirm;
}

export function ConfirmProvider({ children }: { readonly children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [typedText, setTypedText] = useState("");
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>((nextOptions) => {
    resolveRef.current?.(false);
    setOptions(nextOptions);
    setTypedText("");
    setIsOpen(true);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const settle = (confirmed: boolean): void => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setIsOpen(false);
  };

  const requiredText = options?.requiredText;

  return (
    <ConfirmContext value={confirm}>
      {children}
      <AlertDialog open={isOpen} onOpenChange={(open) => !open && settle(false)}>
        <AlertDialogContent className="data-[size=default]:sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{options?.title}</AlertDialogTitle>
            {options?.description && (
              <AlertDialogDescription className="max-h-[50vh] w-full overflow-y-auto text-left whitespace-pre-wrap">
                {options.description}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          {requiredText && (
            <label className="space-y-2 text-sm text-gray-300">
              <span>확인하려면 “{requiredText}”를 입력하세요.</span>
              <Input value={typedText} onChange={(event) => setTypedText(event.target.value)} autoComplete="off" />
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              variant={options?.destructive ? "destructive" : "default"}
              disabled={requiredText !== undefined && typedText !== requiredText}
              onClick={() => settle(true)}
            >
              {options?.confirmLabel ?? "확인"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext>
  );
}
