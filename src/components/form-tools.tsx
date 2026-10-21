import { useBlocker } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";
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
import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/hooks/use-online";

/** Leaving with unsaved changes asks Stay / Discard. There is deliberately no Save option. */
export function UnsavedChangesGuard({ when, onDiscard }: { when: boolean; onDiscard?: () => void }) {
  const { t } = useI18n();
  const blocker = useBlocker({ shouldBlockFn: () => when, enableBeforeUnload: () => when, withResolver: true });
  return (
    <AlertDialog open={blocker.status === "blocked"}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("unsavedTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("unsavedBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => blocker.reset?.()}>{t("stay")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onDiscard?.();
              blocker.proceed?.();
            }}
          >
            {t("discard")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div role="status" className="flex items-start gap-2 rounded-md border border-warning bg-warning/15 px-3 py-2 text-sm text-foreground">
      <WifiOff className="mt-0.5 size-4 shrink-0" />
      <span>{t("offline")}</span>
    </div>
  );
}

export function FieldError({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs text-destructive">{msg}</p>;
}
