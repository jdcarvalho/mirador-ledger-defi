import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import type { ImportMode } from "../bindings/ImportMode";
import type { ImportPreview } from "../bindings/ImportPreview";
import { Modal } from "../components/Modal";
import { errorText } from "../errors";
import { pickJsonToOpen } from "../files";
import { confirmAction } from "../files";
import { useApp, useFmt } from "../store";

export function ImportSheet({ initialPath }: { initialPath: string | null }) {
  const { t } = useTranslation();
  const { closeDialog, reload, toast, navigate } = useApp();
  const f = useFmt();
  const [path, setPath] = useState<string | null>(initialPath);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = useCallback(async () => {
    const p = await pickJsonToOpen();
    if (p) setPath(p);
  }, []);

  useEffect(() => {
    if (!initialPath) void choose();
  }, [initialPath, choose]);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    setPreview(null);
    setError(null);
    api
      .previewImport(path)
      .then((p) => alive && setPreview(p))
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [path]);

  const apply = async () => {
    if (!path || !preview?.valid) return;
    if (mode === "replace" && !(await confirmAction(t("io.replaceConfirm")))) return;
    setBusy(true);
    try {
      const r = await api.applyImport(path, mode);
      toast(t("io.applied", { path: r.backupPath }), "success");
      navigate({ kind: "portfolio", walletId: null });
      await reload();
      closeDialog();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      variant="sheet"
      title={t("io.importTitle")}
      onClose={closeDialog}
      footer={
        <>
          <span className="muted small grow">{t("io.backupNote")}</span>
          <button className="btn" onClick={closeDialog}>
            {t("common.cancel")}
          </button>
          <button className="btn primary" disabled={!preview?.valid || busy} onClick={() => void apply()}>
            {busy ? t("io.importing") : t("io.apply")}
          </button>
        </>
      }
    >
      <div className="field">
        <span>{t("io.file")}</span>
        <div className="row-actions">
          <code className="ellipsis grow">{path ?? "—"}</code>
          <button className="btn" onClick={() => void choose()}>
            {t("io.choose")}
          </button>
        </div>
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {path && !preview && !error && <p className="muted">{t("common.loading")}</p>}
      {preview && (
        <>
          <p className={preview.valid ? "ok-text" : "error-text"}>
            {preview.valid ? `✓ ${t("io.valid")}` : `✕ ${t("io.invalid")}`}
          </p>
          {preview.valid && (
            <dl className="kv">
              <dt>{t("io.schemaVersion")}</dt>
              <dd>
                {preview.schemaVersion ?? "—"}{" "}
                {preview.appVersion && <span className="muted">(v{preview.appVersion})</span>}
              </dd>
              <dt>{t("io.exportedAt")}</dt>
              <dd>{f.date(preview.exportedAt)}</dd>
              <dt>{t("io.wallets")}</dt>
              <dd>
                {preview.wallets} <span className="muted">{preview.walletNames.join(", ")}</span>
              </dd>
              <dt>{t("io.assets")}</dt>
              <dd className="num">{preview.assets}</dd>
              <dt>{t("io.transactions")}</dt>
              <dd className="num">{preview.transactions}</dd>
              <dt>{t("io.defiAccounts")}</dt>
              <dd className="num">{preview.defiAccounts}</dd>
              <dt>{t("io.defiEvents")}</dt>
              <dd className="num">{preview.defiEvents}</dd>
            </dl>
          )}
          {preview.errors.length > 0 && (
            <div className="errors-box" role="alert">
              <strong>{t("io.errors")}</strong>
              <ul>
                {preview.errors.map((e, i) => (
                  <li key={i}>
                    <code>{e.path || "/"}</code> — {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {preview.valid && (
            <fieldset className="field">
              <legend>{t("io.mode")}</legend>
              {(["merge", "replace"] as ImportMode[]).map((m) => (
                <label key={m} className="radio">
                  <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
                  <span>
                    <strong>{t(`io.${m}`)}</strong> <span className="muted">— {t(`io.${m}Hint`)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
    </Modal>
  );
}
