import { useTranslation } from "react-i18next";
import { useApp } from "../store";

export function EmptyState() {
  const { t } = useTranslation();
  const { openDialog } = useApp();
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        ◔
      </div>
      <h2>{t("empty.title")}</h2>
      <p className="muted">{t("empty.body")}</p>
      <div className="row-actions center">
        <button className="btn primary" onClick={() => openDialog({ kind: "wallet", wallet: null })}>
          {t("empty.create")}
        </button>
        <button className="btn" onClick={() => openDialog({ kind: "import", path: null })}>
          {t("empty.import")}
        </button>
      </div>
    </div>
  );
}
