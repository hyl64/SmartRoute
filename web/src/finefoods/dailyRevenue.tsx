// Adapted from FineFoods (MIT), see docs/finefoods.md
import { useMemo } from "react";

import { Area, type AreaConfig } from "@ant-design/plots";
import dayjs from "dayjs";

import { useConfigProvider } from "../context";

type Props = {
  data: AreaConfig["data"];
  height: number;
};

export const DailyRevenue = ({ data, height }: Props) => {
  const { mode } = useConfigProvider();

  const monthly = data.length > 7;
  const config = useMemo<Omit<AreaConfig, "data">>(
    () => ({
      isStack: false,
      xField: "timeText",
      yField: "value",
      seriesField: "state",
      animation: false,
      startOnZero: false,
      smooth: true,
      legend: false,
      xAxis: {
        range: [0, 1],
        label: {
          formatter: (v) => {
            if (monthly) {
              return dayjs(v).format("MM/DD");
            }

            return dayjs(v).format("ddd");
          },
        },
      },
      yAxis: {
        label: {
          formatter: (v) => {
            return `¥${Number(v)}`;
          },
        },
      },
      tooltip: {
        formatter: (data) => {
          return {
            name: data.state,
            value: new Intl.NumberFormat("zh-CN", {
              style: "currency",
              currency: "CNY",
            }).format(data.value),
          };
        },
      },
      theme: mode,
      areaStyle: () => {
        return mode === "dark"
          ? { fill: "l(270) 0:#15171B 0.5:#1677FF 1:#1677FF" }
          : { fill: "l(270) 0:#ffffff 0.5:#D3EBFF 1:#1677FF" };
      },
      color: () => {
        return mode === "dark" ? "#65A9F3" : "#1677FF";
      },
    }),
    [mode, monthly],
  );
  return <Area {...config} data={data} height={height} />;
};
