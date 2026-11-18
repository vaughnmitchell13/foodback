import Link from "next/link";

export default function DishNotFound() {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold">Dish not found</h1>
      <p className="text-muted-foreground">We couldn’t find this menu item.</p>
      <Link href="/protected" className="inline-block text-sm underline underline-offset-4">Back to menu</Link>
    </section>
  );
}
