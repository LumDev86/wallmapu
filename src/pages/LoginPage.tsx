import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff, AlertCircle, CheckCircle2, Users, BarChart3 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const carouselSlides = [
  {
    title: "WallMapu CRM",
    description: "Gestiona usuarios, suscripciones y soporte desde un solo lugar",
    icon: Users,
  },
  {
    title: "Reportes Detallados",
    description: "Analiza el rendimiento de tu negocio con métricas en tiempo real",
    icon: BarChart3,
  },
  {
    title: "Mesa de Ayuda",
    description: "Brinda soporte eficiente y mantén a tus clientes satisfechos",
    icon: CheckCircle2,
  },
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentSlide, setCurrentSlide] = useState(0);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const result = await login(email, password);
      
      if (result.success) {
        toast({
          title: "Bienvenido",
          description: "Has iniciado sesión correctamente",
        });
        navigate("/");
      } else {
        setError(result.error || "Error al iniciar sesión");
      }
    } catch (e) {
      setError("Error inesperado. Intenta de nuevo.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left side - Form */}
      <div className="flex w-full flex-col justify-center px-8 lg:w-1/2 lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-md">
          {/* Logo */}
          <div className="mb-8">
            <div className="flex h-24 w-24 items-center justify-center rounded-xl overflow-hidden bg-white shadow-lg">
              <img
                src="/Logo-WallMapu.png"
                alt="WallMapu Logo"
                className="h-full w-full object-contain p-2"
              />
            </div>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground">Bienvenido</h1>
            <p className="mt-2 text-muted-foreground">
              Ingresa tus credenciales para acceder al panel de administración
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@crm.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" className="h-11 w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Ingresando...
                </>
              ) : (
                "Iniciar sesión"
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              ¿No tienes una cuenta?{" "}
              <a href="/register" className="font-medium text-primary hover:underline">
                Regístrate aquí
              </a>
            </p>
          </div>

          <div className="mt-8 rounded-lg border border-border bg-secondary/50 p-4">
            <p className="text-sm font-medium text-muted-foreground">Demo:</p>
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              <p><span className="font-medium">Admin:</span> admin@crm.com / admin123</p>
              <p><span className="font-medium">Super Admin:</span> superadmin@crm.com / super123</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Decorative with Carousel */}
      <div className="hidden bg-gradient-to-br from-sidebar to-sidebar-accent lg:flex lg:w-1/2 lg:flex-col lg:items-center lg:justify-center lg:p-12">
        <div className="w-full max-w-lg text-center">
          {/* Logo Grande */}
          <div className="mx-auto mb-16 flex h-48 w-48 items-center justify-center rounded-3xl overflow-hidden bg-white shadow-2xl p-6">
            <img
              src="/Logo-WallMapu.png"
              alt="WallMapu Logo"
              className="h-full w-full object-contain"
            />
          </div>

          {/* Carousel Content */}
          <div className="relative min-h-[220px]">
            {carouselSlides.map((slide, index) => {
              const Icon = slide.icon;
              return (
                <div
                  key={index}
                  className={`absolute inset-0 transition-all duration-700 ease-in-out ${
                    index === currentSlide
                      ? "opacity-100 translate-y-0 scale-100"
                      : "opacity-0 translate-y-8 scale-95 pointer-events-none"
                  }`}
                >
                  <div className="rounded-2xl bg-sidebar-accent/40 backdrop-blur-sm border border-sidebar-border/50 p-8">
                    <div className="mb-6 flex justify-center">
                      <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/20 shadow-lg">
                        <Icon className="h-10 w-10 text-primary" />
                      </div>
                    </div>
                    <h2 className="text-4xl font-bold text-sidebar-foreground mb-4">
                      {slide.title}
                    </h2>
                    <p className="text-xl text-sidebar-muted leading-relaxed">
                      {slide.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Carousel Indicators */}
          <div className="mt-20 flex justify-center items-center gap-4">
            {carouselSlides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`transition-all duration-300 ${
                  index === currentSlide
                    ? "h-2.5 w-16 rounded-full bg-primary shadow-lg"
                    : "h-2.5 w-2.5 rounded-full bg-primary/30 hover:bg-primary/50"
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
