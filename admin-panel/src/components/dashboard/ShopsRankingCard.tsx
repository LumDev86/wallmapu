import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useShopsRanking } from "@/hooks/useShopsRanking";
import { Trophy, Store, MapPin, Loader2 } from "lucide-react";

export function ShopsRankingCard() {
  const { data: shops, isLoading, error, isError } = useShopsRanking(10);

  console.log('[ShopsRankingCard] Status:', { isLoading, isError, error, shopsCount: shops?.length });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-600" />
            Ranking de Tiendas
          </CardTitle>
          <CardDescription>Top 10 tiendas con más clicks de potenciales clientes</CardDescription>
        </CardHeader>
        <CardContent className="h-[400px] flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-600" />
            Ranking de Tiendas
          </CardTitle>
          <CardDescription>Top 10 tiendas con más clicks de potenciales clientes</CardDescription>
        </CardHeader>
        <CardContent className="h-[400px] flex items-center justify-center">
          <div className="text-center space-y-2">
            <p className="text-destructive font-semibold">Error al cargar ranking</p>
            <p className="text-sm text-muted-foreground">{error?.message || 'Error desconocido'}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!shops || shops.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-yellow-600" />
            Ranking de Tiendas
          </CardTitle>
          <CardDescription>Top 10 tiendas con más clicks de potenciales clientes</CardDescription>
        </CardHeader>
        <CardContent className="h-[400px] flex items-center justify-center">
          <p className="text-muted-foreground">No hay datos disponibles</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-yellow-600" />
          Ranking de Tiendas
        </CardTitle>
        <CardDescription>Top 10 tiendas con más clicks de potenciales clientes</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {shops.map((shop, index) => (
            <div
              key={shop.id}
              className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 font-semibold text-primary">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{shop.name}</span>
                    {shop.shopCode && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 font-mono">
                        {shop.shopCode}
                      </span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      shop.type === 'wholesaler'
                        ? 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                    }`}>
                      {shop.type === 'wholesaler' ? 'Mayorista' : 'Minorista'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                    <MapPin className="h-3 w-3" />
                    {shop.city}, {shop.province}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {shop.owner.name} • {shop.owner.email}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-primary">{shop.clickCount}</div>
                <div className="text-xs text-muted-foreground">clicks</div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
