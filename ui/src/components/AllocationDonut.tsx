import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { AllocationSlice } from "../bindings/AllocationSlice";
import { useFmt } from "../store";
import { EChart, type EChartsOption } from "./EChart";

const COLORS = [
  "#3861FB",
  "#F7931A",
  "#16C784",
  "#9945FF",
  "#F3BA2F",
  "#EA3943",
  "#26A17B",
  "#8247E5",
  "#00B3FF",
  "#A6B0C3",
];

export function AllocationDonut({ slices }: { slices: AllocationSlice[] }) {
  const { t } = useTranslation();
  const f = useFmt();
  const data = useMemo(
    () =>
      slices.map((s) => ({
        name: s.isOthers ? t("allocation.others") : s.label,
        value: Number(s.value),
        pct: s.pct,
        raw: s.value,
      })),
    [slices, t],
  );
  const option: EChartsOption = useMemo(
    () => ({
      color: COLORS,
      tooltip: {
        trigger: "item",
        formatter: (p: { name: string; data: { pct: string; raw: string } }) =>
          `${p.name}: ${f.share(p.data.pct)}${f.privacy ? "" : ` · ${f.fiat(p.data.raw)}`}`,
      },
      series: [
        {
          type: "pie",
          radius: ["58%", "85%"],
          avoidLabelOverlap: true,
          label: { show: false },
          itemStyle: { borderWidth: 2, borderColor: "transparent" },
          data,
        },
      ],
    }),
    [data, f],
  );
  if (!slices.length) return null;
  return (
    <section className="card donut-card" aria-label={t("allocation.title")}>
      <h3 className="card-title">{t("allocation.title")}</h3>
      <EChart
        option={option}
        height={180}
        ariaLabel={`${t("allocation.title")}: ${data.map((d) => `${d.name} ${f.share(d.pct)}`).join(", ")}`}
      />
      <ul className="legend">
        {data.map((d, i) => (
          <li key={d.name}>
            <span className="dot" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
            <span className="grow">{d.name}</span>
            <span className="num">{f.share(d.pct)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
