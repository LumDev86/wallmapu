import { Card, CardContent } from "@/components/ui/card";
import { Image, Clock, CheckCircle, XCircle, Ban } from "lucide-react";
import { BannerStats } from "@/services/api";

interface BannerStatsCardsProps {
  stats: BannerStats | undefined;
  isLoading: boolean;
}

export function BannerStatsCards({ stats, isLoading }: BannerStatsCardsProps) {
  const cards = [
    {
      title: "Total",
      value: stats?.total || 0,
      icon: Image,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
    },
    {
      title: "Pendientes",
      value: stats?.pending || 0,
      icon: Clock,
      color: "text-yellow-600",
      bgColor: "bg-yellow-100",
    },
    {
      title: "Activos",
      value: stats?.active || 0,
      icon: CheckCircle,
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      title: "Rechazados",
      value: stats?.rejected || 0,
      icon: XCircle,
      color: "text-red-600",
      bgColor: "bg-red-100",
    },
    {
      title: "Inactivos",
      value: stats?.inactive || 0,
      icon: Ban,
      color: "text-gray-600",
      bgColor: "bg-gray-100",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {card.title}
                </p>
                <p className="text-2xl font-bold">
                  {isLoading ? "..." : card.value}
                </p>
              </div>
              <div className={`p-3 rounded-full ${card.bgColor}`}>
                <card.icon className={`h-5 w-5 ${card.color}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
