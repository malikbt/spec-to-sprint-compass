import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n";
import { UnsavedChangesGuard } from "@/components/form-tools";
export function useDraftClose(dirty:boolean,clear:()=>void,close:()=>void){
 const {t}=useI18n();const [asking,setAsking]=useState(false);
 return {close:()=>dirty?setAsking(true):close(),guard:<><UnsavedChangesGuard when={dirty} onDiscard={clear}/><AlertDialog open={asking} onOpenChange={setAsking}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("unsavedTitle")}</AlertDialogTitle><AlertDialogDescription>{t("unsavedBody")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("stay")}</AlertDialogCancel><AlertDialogAction onClick={()=>{clear();setAsking(false);close();}}>{t("discard")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>};
}
