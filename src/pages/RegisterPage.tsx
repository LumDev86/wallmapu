import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function RegisterPage() {
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "+54",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordStrength, setPasswordStrength] = useState<{
    score: number;
    feedback: string;
  }>({ score: 0, feedback: "" });

  const navigate = useNavigate();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'phone' && !value.startsWith('+54')) {
      setFormData((prev) => ({ ...prev, phone: '+54' }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "password") {
      checkPasswordStrength(value);
    }
  };

  const checkPasswordStrength = (password: string) => {
    let score = 0;
    let feedback = "";

    if (password.length >= 8) score++;
    if (password.match(/[a-z]/)) score++;
    if (password.match(/[A-Z]/)) score++;
    if (password.match(/[0-9]/)) score++;
    if (password.match(/[^a-zA-Z0-9]/)) score++;

    if (score === 0) {
      feedback = "";
    } else if (score <= 2) {
      feedback = "Débil";
    } else if (score === 3) {
      feedback = "Media";
    } else if (score === 4) {
      feedback = "Fuerte";
    } else {
      feedback = "Muy fuerte";
    }

    setPasswordStrength({ score, feedback });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validaciones
    if (formData.password !== formData.confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    if (formData.password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres");
      return;
    }

    setIsLoading(true);

    try {
      const result = await register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        role: "admin",
      });

      if (result.success) {
        toast({
          title: "Registro exitoso",
          description: "Tu cuenta ha sido creada. Redirigiendo al login...",
        });

        setTimeout(() => {
          navigate("/login");
        }, 1500);
      } else {
        setError(result.error || "Error al crear la cuenta");
      }
    } catch (e) {
      setError("Error inesperado. Intenta de nuevo.");
    } finally {
      setIsLoading(false);
    }
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength.score <= 2) return "bg-destructive";
    if (passwordStrength.score === 3) return "bg-yellow-500";
    return "bg-green-500";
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
                src="/logo-wallmapu.png"
                alt="wallmapu Logo"
                className="h-full w-full object-contain p-2"
              />
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground">Crear cuenta</h1>
            <p className="mt-2 text-muted-foreground">
              Completa el formulario para registrarte en wallmapu CRM
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre completo</Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Juan Carlos Pérez"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Teléfono</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="Ej: +5491112345678 o 1112345678"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">
                  Puedes usar el formato: +54..., 54... o solo números
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="usuario@ejemplo.com"
                value={formData.email}
                onChange={handleInputChange}
                required
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleInputChange}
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
              {formData.password && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[...Array(5)].map((_, i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full ${
                          i < passwordStrength.score
                            ? getPasswordStrengthColor()
                            : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                  {passwordStrength.feedback && (
                    <p className="text-xs text-muted-foreground">
                      Seguridad: {passwordStrength.feedback}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  required
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {formData.confirmPassword &&
                formData.password === formData.confirmPassword && (
                  <div className="flex items-center gap-1 text-xs text-green-600">
                    <CheckCircle2 className="h-3 w-3" />
                    Las contraseñas coinciden
                  </div>
                )}
            </div>

            <Button type="submit" className="h-11 w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creando cuenta...
                </>
              ) : (
                "Registrarse"
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              ¿Ya tienes una cuenta?{" "}
              <a href="/login" className="font-medium text-primary hover:underline">
                Inicia sesión aquí
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* Right side - Decorative */}
      <div className="hidden bg-gradient-to-br from-sidebar to-sidebar-accent lg:flex lg:w-1/2 lg:flex-col lg:items-center lg:justify-center lg:p-12">
        <div className="w-full max-w-lg text-center">
          {/* Logo Grande */}
          <div className="mx-auto mb-12 flex h-48 w-48 items-center justify-center rounded-3xl overflow-hidden bg-white shadow-2xl p-6">
            <img
              src="/logo-wallmapu.png"
              alt="wallmapu Logo"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="rounded-2xl bg-sidebar-accent/40 backdrop-blur-sm border border-sidebar-border/50 p-8">
            <h2 className="text-4xl font-bold text-sidebar-foreground mb-6">
              Únete a wallmapu CRM
            </h2>
            <p className="text-xl text-sidebar-muted leading-relaxed mb-8">
              Gestiona tu negocio de manera eficiente con nuestra plataforma integral
            </p>

            <div className="grid grid-cols-1 gap-4 text-left">
              <div className="flex items-start gap-4 rounded-xl bg-sidebar-accent/60 p-5 border border-sidebar-border/30">
                <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/20 shadow-md">
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-sidebar-foreground mb-1">
                    Gestión completa
                  </h3>
                  <p className="text-sm text-sidebar-muted">
                    Usuarios, suscripciones y tickets en un solo lugar
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-4 rounded-xl bg-sidebar-accent/60 p-5 border border-sidebar-border/30">
                <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/20 shadow-md">
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-sidebar-foreground mb-1">
                    Reportes detallados
                  </h3>
                  <p className="text-sm text-sidebar-muted">
                    Analiza el rendimiento de tu negocio
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
