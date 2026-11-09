import { LogoutButton } from "@/components/logout-button";

export default function ProtectedPage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col gap-3 p-8">
      <header className="flex items-center justify-between gap-4 border-b pb-4">
        <h1 className="text-2xl font-semibold">Foodback</h1>
        <LogoutButton />
      </header>
      <p>You’re signed in with a verified William &amp; Mary account.</p>
    </main>
  );
}
