import RegistrationForm from "@/components/auth/registration-form"

export default function RegisterPage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-md px-4 py-8 lg:py-16">
        <h1 className="mb-8 text-center text-2xl font-bold text-foreground lg:text-3xl">Crear Cuenta</h1>
        <RegistrationForm />
      </div>
    </main>
  )
}
