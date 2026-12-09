import { subWeeks, startOfMonth, startOfYear, isWithinInterval, subMonths } from "date-fns";
import { Sales, TimeRange } from "../types/types";

// Filtro por período
export const filterSalesByTime = (sales: Sales[] | undefined, filter: TimeRange): Sales[] => {
  if (!sales || !Array.isArray(sales)) {
    return [];
  }

  const today = new Date();

  if (filter === "all") {
    return sales;
  }

  let startDate: Date;
  let endDate = today;

  if (typeof filter === "object" && filter.type === "custom") {
    startDate = filter.startDate;
    endDate = filter.endDate;
  } else {
    switch (filter) {
      case "lastWeek":
        startDate = subWeeks(today, 1);
        break;
      case "thisMonth":
        startDate = startOfMonth(today);
        break;
      case "lastThreeMonths":
        startDate = subMonths(today, 3);
        break;
      case "thisYear":
        startDate = startOfYear(today);
        break;
      default:
        return sales;
    }
  }

  return sales.filter((sale) => {
    const saleDate = new Date(sale.created_at);
    return isWithinInterval(saleDate, { start: startDate, end: endDate });
  });
};

// Função para o gráfico de crescimento
export const getSalesGrowthData = (sales: Sales[] = []) => {
  const monthlyTotals: { [key: string]: number } = {};
  sales.forEach((sale) => {
    const date = new Date(sale.created_at);
    const monthYear = `${date.getFullYear()}-${date.getMonth() + 1}`;
    monthlyTotals[monthYear] = (monthlyTotals[monthYear] || 0) + sale.total_value;
  });

  return Object.entries(monthlyTotals)
    .map(([monthYear, totalSales]) => {
      const [year, month] = monthYear.split("-");
      const monthNames = [
        "Jan",
        "Fev",
        "Mar",
        "Abr",
        "Mai",
        "Jun",
        "Jul",
        "Ago",
        "Set",
        "Out",
        "Nov",
        "Dez",
      ];

      return {
        month: `${monthNames[parseInt(month) - 1]} ${year}`,
        totalSales,
      };
    })
    .sort((a, b) => {
      const [aMonth, aYear] = a.month.split(" ");
      const [bMonth, bYear] = b.month.split(" ");

      const monthIndex = (m: string) =>
        [
          "Jan",
          "Fev",
          "Mar",
          "Abr",
          "Mai",
          "Jun",
          "Jul",
          "Ago",
          "Set",
          "Out",
          "Nov",
          "Dez",
        ].indexOf(m);

      return parseInt(aYear) - parseInt(bYear) || monthIndex(aMonth) - monthIndex(bMonth);
    });
};

// Função para pegar os dados do gráfico de tipos de vendas (por tipo de curso)
export const getSalesTypesData = (sales: Sales[] = []) => {
  const totals = sales.reduce(
    (acc, sale) => {
      if (sale.course_type === "presencial") {
        acc.presencial += sale.total_value;
      } else {
        acc.online += sale.total_value;
      }
      return acc;
    },
    { presencial: 0, online: 0 },
  );

  return [{ presencial: totals.presencial, online: totals.online }];
};

// Nova função para pegar os dados por nome do curso
export const getSalesCoursesData = (sales: Sales[] = []) => {
  const totalsByCourse: { [key: string]: number } = {};
  sales.forEach((sale) => {
    const courseName = sale.course;
    totalsByCourse[courseName] = (totalsByCourse[courseName] || 0) + sale.total_value;
  });

  return Object.entries(totalsByCourse).map(([name, value]) => ({
    name,
    value,
  }));
};
