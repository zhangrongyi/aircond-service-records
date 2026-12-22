import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lang";
import { LoginForm } from "@/components/login-form";
import { currentUser } from "@/lib/http";
import { getShop } from "@/lib/settings";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 py-8">
      <div className="flex items-center justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo.webp" alt={getShop().name} width={132} height={46} className="h-auto w-33" />
        <LangSwitch />
      </div>
      <LoginForm />
    </main>
  );
}
