"use client";

import dynamic from "next/dynamic";
import { ChartSkeleton } from "./Skeleton";

export const AssessmentTrendChart = dynamic(
  () => import("./Charts").then((m) => m.AssessmentTrendChart),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  }
);

export const MetricBarChart = dynamic(
  () => import("./Charts").then((m) => m.MetricBarChart),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  }
);
