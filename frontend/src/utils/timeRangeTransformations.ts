function formatDate(date: Date): string {
  // Usa componentes locais para manter alinhado com datas construidas em horario local
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function convertTimeRangeToParams(
  tr: string | { type: "custom"; startDate: Date; endDate: Date } | undefined,
) {
  const now = new Date();
  let from: string | undefined;
  let to: string | undefined;
  if (tr) {
    if (typeof tr === "string") {
      // trata os casos string do seu TimeRange
      switch (tr) {
        case "lastWeek": {
          const start = new Date();
          start.setDate(now.getDate() - 7);
          from = formatDate(start);
          to = formatDate(now);
          break;
        }
        case "thisMonth": {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          from = formatDate(start);
          to = formatDate(now);
          break;
        }
        case "lastThreeMonths": {
          const start = new Date();
          start.setMonth(now.getMonth() - 3);
          from = formatDate(start);
          to = formatDate(now);
          break;
        }
        case "thisYear": {
          const start = new Date(now.getFullYear(), 0, 1);
          from = formatDate(start);
          to = formatDate(now);
          break;
        }
        case "all": {
          // deixa from/to indefinidos para trazer tudo (ou o back decide)
          break;
        }
        default: {
          // caso seu TimeRange tenha outros valores string
          break;
        }
      }
    } else if (typeof tr === "object" && tr.type === "custom") {
      // custom com datas já em Date
      from = formatDate(tr.startDate);
      to = formatDate(tr.endDate);
    }
  }
  return { from, to };
}
