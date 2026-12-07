import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "../components/Modal";
import { QrCode } from "../components/QrCode";
import { donationAddresses, donationUri, type DonationAddress } from "../donations";
import { useApp } from "../store";

function AddressCard({ d }: { d: DonationAddress }) {
  const { t } = useTranslation();
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d.address.trim());
      setCopied(true);
      toast(t("donate.copied"), "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast(t("donate.copyFailed"), "error");
    }
  };
  return (
    <section className="donate-card">
      <QrCode text={donationUri(d)} label={t("donate.qrLabel", { name: t(`donate.${d.id}.name`) })} />
      <div className="donate-info">
        <h4>{t(`donate.${d.id}.name`)}</h4>
        <p className="muted small">{t(`donate.${d.id}.networks`)}</p>
        <code className="donate-address">{d.address.trim()}</code>
        <div>
          <button className="btn" onClick={() => void copy()}>
            {copied ? `✓ ${t("donate.copiedShort")}` : t("donate.copy")}
          </button>
        </div>
        <p className="muted small">{t(`donate.${d.id}.warning`)}</p>
      </div>
    </section>
  );
}

export function DonateDialog({ list }: { list?: DonationAddress[] }) {
  const { t } = useTranslation();
  const { closeDialog } = useApp();
  const addresses = donationAddresses(list);
  return (
    <Modal
      title={t("donate.title")}
      onClose={closeDialog}
      wide
      footer={
        <>
          <span className="grow" />
          <button className="btn primary" onClick={closeDialog}>
            {t("common.close")}
          </button>
        </>
      }
    >
      <p>{t("donate.intro")}</p>
      {addresses.map((d) => (
        <AddressCard key={d.id} d={d} />
      ))}
      <p className="muted small">{t("donate.note")}</p>
    </Modal>
  );
}
