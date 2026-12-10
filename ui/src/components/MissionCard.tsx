import { useTranslation } from "react-i18next";
import type { MissionProgress } from "../bindings/MissionProgress";
import { useFmt } from "../store";

/** "Missão Bitcoin": progress bar to the BTC target, with one tick per milestone. */
export function MissionCard({ mission, onEdit }: { mission: MissionProgress; onEdit: () => void }) {
  const { t } = useTranslation();
  const f = useFmt();
  const target = Number(mission.target);
  const pct = Number(mission.pct);
  const btc = (v: string) => (f.privacy ? "••••" : `${f.crypto(v)} BTC`);

  return (
    <section className={`card mission ${mission.done ? "done" : ""}`} aria-label={t("mission.title")}>
      <div className="mission-head">
        <h3 className="card-title">₿ {t("mission.title")}</h3>
        <span className="muted num">
          {btc(mission.held)} / {btc(mission.target)} · {pct.toFixed(1).replace(".", ",")}%
        </span>
        <span className="grow" />
        <button className="link" onClick={onEdit}>
          {t("common.edit")}
        </button>
      </div>
      <div
        className="mission-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-valuetext={`${mission.reached} / ${mission.milestones.length}`}
      >
        <div className="mission-fill" style={{ width: `${pct}%` }} />
        {mission.milestones.map((m, i) => {
          const left = (Number(m) / target) * 100;
          const hit = i < mission.reached;
          const latest = i === mission.reached - 1;
          const dense = mission.milestones.length > 20;
          return (
            <div
              key={m}
              className={`mission-tick ${hit ? "hit" : ""} ${latest ? "latest" : ""} ${i === mission.milestones.length - 1 ? "goal" : ""}`}
              style={{ left: `${left}%` }}
              title={btc(m)}
            >
              {(!dense || i % 5 === 4 || i === mission.milestones.length - 1) && (
                <span className="mission-label num">{f.privacy ? "" : f.crypto(m)}</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="muted mission-foot">
        {mission.done
          ? t("mission.done")
          : t("mission.next", {
              reached: mission.reached,
              total: mission.milestones.length,
              toNext: btc(mission.toNext),
              next: btc(mission.nextMilestone ?? mission.target),
              remaining: btc(mission.remaining),
            })}
      </p>
    </section>
  );
}
