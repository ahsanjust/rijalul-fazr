import { bn } from "@/lib/i18n/todayBn";

/** Spec layout row 12: Arabic dua in Amiri with its Bangla meaning underneath. */
export function DuaFooter() {
  return (
    <footer className="rf-dua-footer">
      <p lang="ar" dir="rtl" className="rf-arabic">
        {bn.note.duaArabic}
      </p>
      <p className="rf-caption rf-muted">{bn.note.duaBangla}</p>
    </footer>
  );
}
